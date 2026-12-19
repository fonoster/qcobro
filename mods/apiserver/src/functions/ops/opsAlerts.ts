import type { FonosterCallsStatus } from "../../services/fonosterCallsStatus.js";

const MINUTE_MS = 60_000;
const ENGINE_STOPPED_MINUTES = 5;
const MIN_PROVIDER_ERRORS = 5;
const MIN_SETTLED = 20;
const MAX_FAILED_SHARE = 0.8;

export type OpsAlertKind =
  | "engine_stopped"
  | "calls_paused"
  | "auto_paused"
  | "provider_errors"
  | "channel_failing"
  | "no_results"
  | "sync_late"
  | "payment_failed";

/** One open problem. `key` says which one within its kind: a channel, or a record's id. */
export interface OpsAlert {
  kind: OpsAlertKind;
  key: string;
  /** A campaign's or portfolio's name; empty when the kind has none. */
  name: string;
  count: number;
  total: number;
  /** When it started, or the last time it was fine. Null when not known. */
  since: string | null;
}

export interface OpsConditions {
  now: Date;
  engine: { enabled: boolean; tickSeconds: number; lastTickAt: Date | null };
  callsStatus: FonosterCallsStatus;
  autoPaused: { id: string; name: string; updatedAt: Date }[];
  /** Provider-side dispatch errors in the last hour, per channel. */
  providerErrors: { channel: string; count: number }[];
  /** Attempts of the last hour that have a result, per channel. */
  settledLastHour: { channel: string; failed: number; total: number }[];
  /** Calls still waiting for a result, and the oldest one's time. */
  noResults: { count: number; oldest: Date | null };
  lateSyncs: { id: string; name: string; lastSyncedAt: Date | null }[];
  paymentFailed: { workspaceRef: string; since: Date }[];
}

/** The open alerts, most urgent kind first. Nothing is stored: an alert lasts as long as its cause. */
export function opsAlerts(c: OpsConditions): OpsAlert[] {
  const alerts: OpsAlert[] = [];
  const add = (
    kind: OpsAlertKind,
    key: string,
    rest: { name?: string; count?: number; total?: number; since?: Date | null } = {}
  ) =>
    alerts.push({
      kind,
      key,
      name: rest.name ?? "",
      count: rest.count ?? 0,
      total: rest.total ?? 0,
      since: rest.since?.toISOString() ?? null
    });

  // A slow tick setting must not read as a stopped engine.
  const silenceMs = Math.max(ENGINE_STOPPED_MINUTES * MINUTE_MS, 3 * c.engine.tickSeconds * 1000);
  const { lastTickAt } = c.engine;
  if (c.engine.enabled && (!lastTickAt || c.now.getTime() - lastTickAt.getTime() > silenceMs)) {
    add("engine_stopped", "engine", { since: lastTickAt });
  }
  if (c.callsStatus === "paused") add("calls_paused", "fonoster");
  for (const a of c.autoPaused) add("auto_paused", a.id, { name: a.name, since: a.updatedAt });
  for (const e of c.providerErrors) {
    if (e.count >= MIN_PROVIDER_ERRORS) add("provider_errors", e.channel, { count: e.count });
  }
  for (const s of c.settledLastHour) {
    if (s.total >= MIN_SETTLED && s.failed / s.total > MAX_FAILED_SHARE) {
      add("channel_failing", s.channel, { count: s.failed, total: s.total });
    }
  }
  if (c.noResults.count > 0) {
    add("no_results", "voice", { count: c.noResults.count, since: c.noResults.oldest });
  }
  for (const p of c.lateSyncs) add("sync_late", p.id, { name: p.name, since: p.lastSyncedAt });
  for (const p of c.paymentFailed) add("payment_failed", p.workspaceRef, { since: p.since });
  return alerts;
}
