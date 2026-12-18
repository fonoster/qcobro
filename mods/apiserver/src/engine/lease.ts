import { randomUUID } from "node:crypto";

/**
 * A single-writer guard, as a row rather than a session-scoped advisory lock. Originally the
 * campaigns engine's own guard; reused as-is by the voice completion sweep under a distinct
 * `id` (see `startVoiceCompletionSweep.ts`) so a multi-replica deployment doesn't run N
 * concurrent sweep passes. Each `id` is independent — acquiring one never contends with the
 * other.
 *
 * Why not `pg_try_advisory_lock`: advisory locks belong to a Postgres *session*, but Prisma
 * routes each `$queryRaw` to an arbitrary connection from its pool. Acquiring on one
 * connection and releasing on another makes `pg_advisory_unlock` return `false` — a warning,
 * never an error — leaving the lock held by a connection that is idle but very much alive.
 * From then on a tick only ran when its lock query happened to land back on that same
 * connection; every other tick returned having done nothing, with no log and no event. In
 * production this silently cost multi-minute to multi-hour stretches of dispatch, ending
 * only when the pool recycled the holding connection.
 *
 * A lease row has none of that connection affinity: any connection can read and write it, so
 * claim and renewal are unaffected by which one the pool hands out. A holder that dies simply
 * stops renewing and the lease expires, which is also the failover path across instances.
 *
 * Note this is deliberately *not* released after each tick — the holder renews it, so a
 * healthy instance keeps ticking and peers stay quiet. It is released on graceful shutdown so
 * a redeploy fails over immediately rather than waiting out the TTL.
 */

/** The campaigns engine's own lease row id — the default, for backward compatibility. */
export const LEASE_ID = "engine";

/** The `$queryRaw` surface this needs — satisfied structurally by the Prisma client. */
export interface LeaseClient {
  $queryRaw<T = unknown>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T>;
}

export interface EngineLease {
  /**
   * Claim the lease, or renew it when already held by this instance. `false` means a
   * different instance holds an unexpired lease and this process must not tick.
   */
  acquire(): Promise<boolean>;
  /** Expire this instance's lease so a peer can take over without waiting out the TTL. */
  release(): Promise<void>;
  /** This process's opaque identity, for logging. */
  readonly holder: string;
}

export interface EngineLeaseOptions {
  /**
   * How long a claim stays valid *without renewal*. A caller that renews — the engine
   * runner does, on a heartbeat — can keep this short, and it then bounds only how long a
   * dead holder blocks its peers. A caller that does NOT renew must size it above its
   * longest operation, or a peer could claim the lease out from under work in progress.
   */
  ttlSeconds: number;
  /** Overridable for tests; defaults to a per-process UUID. */
  holder?: string;
  /**
   * The lease row's id. Defaults to {@link LEASE_ID} (the campaigns engine's own lease); a
   * caller guarding a different single-writer job (e.g. the voice completion sweep) must
   * pass a distinct id so the two leases don't contend for the same row.
   */
  id?: string;
}

export function createEngineLease(client: LeaseClient, opts: EngineLeaseOptions): EngineLease {
  const holder = opts.holder ?? randomUUID();
  const ttlSeconds = Math.max(1, opts.ttlSeconds);
  const id = opts.id ?? LEASE_ID;

  return {
    holder,

    async acquire(): Promise<boolean> {
      // One statement, so the check and the claim cannot interleave with a peer's. The
      // WHERE on the conflict path is what makes it safe: an unexpired lease held by
      // someone else updates nothing and returns no rows.
      const rows = await client.$queryRaw<{ holder: string }[]>`
        INSERT INTO engine_lease (id, holder, "expiresAt")
        VALUES (${id}, ${holder}, now() + make_interval(secs => ${ttlSeconds}))
        ON CONFLICT (id) DO UPDATE
           SET holder = EXCLUDED.holder,
               "expiresAt" = EXCLUDED."expiresAt"
         WHERE engine_lease."expiresAt" <= now()
            OR engine_lease.holder = EXCLUDED.holder
        RETURNING holder`;
      return rows.length > 0;
    },

    async release(): Promise<void> {
      // Scoped to this holder so a late release can never expire a peer's fresh claim.
      // A second in the past: expiresAt keeps milliseconds, and now() rounded up could
      // still be ahead of a peer's next now(), refusing its claim.
      await client.$queryRaw`
        UPDATE engine_lease
           SET "expiresAt" = now() - interval '1 second'
         WHERE id = ${id} AND holder = ${holder}`;
    }
  };
}
