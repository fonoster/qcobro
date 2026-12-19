import type { PrismaClient } from "@prisma/client";
import { localDateString, type QCobroConfig } from "@qcobro/common";
import type { FonosterCallsStatus } from "../../services/fonosterCallsStatus.js";
import { countedPayments, readPayments } from "../recovery/payments.js";
import { opsAlerts, type OpsAlert } from "./opsAlerts.js";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const SERIES_DAYS = 14;
const NO_RESULT_MINUTES = 75;
const SYNC_LATE_HOURS = 48;
const DEFAULT_TIMEZONE = "America/Santo_Domingo";

export interface OpsChannel {
  channel: string;
  total: number;
  delivered: number;
  failed: number;
}

/** What `GET /api/ops/metrics` answers: every workspace of the deployment together. */
export interface OpsSnapshot {
  schema: 1;
  ts: string;
  alerts: OpsAlert[];
  calls_status: FonosterCallsStatus;
  gestiones: {
    h24: number;
    delivered_24h: number;
    failed_24h: number;
    engaged_24h: number;
    promises_24h: number;
    channels_24h: OpsChannel[];
    /** The last 14 periods of 24 hours, oldest first; the last one is `h24`. */
    daily: number[];
  };
  recovered: {
    /** Con gestión only, as the console's Recuperado. */
    currencies: { currency: string; d7: number; today: number }[];
    payments_7d: number;
    with_gestion_7d: number;
    promises_due_today: number;
  };
  campaigns: {
    active: number;
    paused: number;
    auto_paused: number;
    accounts: number;
    portfolios: number;
    synced_24h: number;
  };
  customers: {
    workspaces: number;
    active_7d: number;
    /** False when billing is off: the three figures below mean nothing then. */
    billing: boolean;
    paying: number;
    past_due: number;
    used_7d_micro: number;
    currency: string;
  };
}

export interface OpsSnapshotDeps {
  callsStatus: () => Promise<FonosterCallsStatus>;
  engine: Pick<QCobroConfig["engine"], "enabled" | "tickSeconds">;
  billing: QCobroConfig["billing"];
  now?: () => Date;
}

const count = (value: bigint | number | null | undefined) => Number(value ?? 0);

/** Payments and due promises, each in its own workspace's currency and calendar day. */
async function readRecovered(prisma: PrismaClient, now: Date): Promise<OpsSnapshot["recovered"]> {
  const [paid, promised, settings] = await Promise.all([
    prisma.portfolio.findMany({
      where: { payments: { some: { date: { gte: new Date(now.getTime() - 9 * DAY_MS) } } } },
      select: { workspaceRef: true },
      distinct: ["workspaceRef"]
    }),
    prisma.paymentPromise.findMany({
      where: {
        status: "PENDING",
        dueDate: {
          gte: new Date(now.getTime() - 2 * DAY_MS),
          lt: new Date(now.getTime() + 2 * DAY_MS)
        }
      },
      select: {
        dueDate: true,
        portfolioAccount: { select: { portfolio: { select: { workspaceRef: true } } } }
      }
    }),
    prisma.workspaceSettings.findMany({
      select: { workspaceRef: true, timezone: true, currency: true }
    })
  ]);
  const byRef = new Map(settings.map((s) => [s.workspaceRef, s]));
  const timezoneOf = (ref: string) => byRef.get(ref)?.timezone ?? DEFAULT_TIMEZONE;

  const currencies = new Map<string, { d7: number; today: number }>();
  let payments7d = 0;
  let withGestion7d = 0;
  for (const { workspaceRef } of paid) {
    const timezone = timezoneOf(workspaceRef);
    const to = localDateString(now, timezone);
    const from = new Date(Date.parse(`${to}T00:00:00Z`) - 6 * DAY_MS).toISOString().slice(0, 10);
    const rows = countedPayments(
      await readPayments(prisma as never, workspaceRef, { from, to }, timezone, now)
    );
    const currency = byRef.get(workspaceRef)?.currency ?? "USD";
    for (const row of rows) {
      payments7d++;
      if (!row.context.hasGestion) continue;
      withGestion7d++;
      const sum = currencies.get(currency) ?? { d7: 0, today: 0 };
      sum.d7 += row.amount;
      if (row.date === to) sum.today += row.amount;
      currencies.set(currency, sum);
    }
  }
  return {
    currencies: [...currencies]
      .map(([currency, s]) => ({ currency, d7: Math.round(s.d7), today: Math.round(s.today) }))
      .sort((a, b) => a.currency.localeCompare(b.currency)),
    payments_7d: payments7d,
    with_gestion_7d: withGestion7d,
    promises_due_today: promised.filter(
      (p) =>
        p.dueDate.toISOString().slice(0, 10) ===
        localDateString(now, timezoneOf(p.portfolioAccount.portfolio.workspaceRef))
    ).length
  };
}

/**
 * Reads the whole deployment's state for the operator's widget. Read-only. A gestión that
 * corrects another (`correctedEntryId`) isn't an attempt, so it isn't counted.
 */
export function createReadOpsSnapshot(prisma: PrismaClient, deps: OpsSnapshotDeps) {
  return async (): Promise<OpsSnapshot> => {
    const now = deps.now?.() ?? new Date();
    const ago = (ms: number) => new Date(now.getTime() - ms);
    const attempts = { correctedEntryId: null } as const;
    const last24h = { ...attempts, contactedAt: { gt: ago(DAY_MS), lte: now } };
    const inFlightCampaign = {
      status: "ACTIVE" as const,
      OR: [{ endDate: null }, { endDate: { gte: now } }]
    };
    const livePortfolio = { archivedAt: null };

    const callsStatus = deps.callsStatus();
    const [byChannel, engaged, promises, daily] = await Promise.all([
      prisma.accountContactLog.groupBy({
        by: ["agentType", "delivery"],
        where: last24h,
        _count: { _all: true }
      }),
      prisma.accountContactLog.count({ where: { ...last24h, path: "ENGAGED" } }),
      prisma.paymentPromise.count({ where: { createdAt: { gt: ago(DAY_MS), lte: now } } }),
      // The columns hold UTC without a zone, so the parameter is converted to match.
      prisma.$queryRaw<{ age: number; count: bigint }[]>`
        SELECT floor(extract(epoch FROM (${now}::timestamptz AT TIME ZONE 'UTC') - "contactedAt")
                     / 86400)::int AS age, count(*) AS count
          FROM account_contact_logs
         WHERE "correctedEntryId" IS NULL
           AND "contactedAt" > (${ago(SERIES_DAYS * DAY_MS)}::timestamptz AT TIME ZONE 'UTC')
           AND "contactedAt" <= (${now}::timestamptz AT TIME ZONE 'UTC')
         GROUP BY 1`
    ]);
    const [campaigns, accounts, portfolios, synced, workspaces, active, recovered] =
      await Promise.all([
        prisma.campaign.groupBy({ by: ["status", "pauseReason"], _count: { _all: true } }),
        prisma.portfolioAccount.count({ where: { archivedAt: null, portfolio: livePortfolio } }),
        prisma.portfolio.count({ where: livePortfolio }),
        prisma.portfolio.count({ where: { ...livePortfolio, lastSyncedAt: { gt: ago(DAY_MS) } } }),
        prisma.$queryRaw<{ count: bigint }[]>`
          SELECT count(*) AS count FROM (
            SELECT "workspaceRef" FROM portfolios
            UNION SELECT "workspaceRef" FROM campaigns
            UNION SELECT "workspaceRef" FROM workspace_settings
          ) refs`,
        prisma.portfolio.findMany({
          where: {
            accounts: {
              some: {
                contactLogs: { some: { ...attempts, contactedAt: { gt: ago(7 * DAY_MS) } } }
              }
            }
          },
          select: { workspaceRef: true },
          distinct: ["workspaceRef"]
        }),
        readRecovered(prisma, now)
      ]);
    const billingOn = deps.billing?.enabled === true;
    const [enrolled, pastDue, used] = billingOn
      ? await Promise.all([
          prisma.workspaceBilling.count(),
          prisma.workspaceBilling.findMany({
            where: { billingAccount: { paymentFailed: true } },
            select: { workspaceRef: true, billingAccount: { select: { updatedAt: true } } }
          }),
          prisma.usageRecord.aggregate({
            where: { at: { gt: ago(7 * DAY_MS) } },
            _sum: { amountMicro: true }
          })
        ])
      : [0, [], null];

    const waiting = {
      ...attempts,
      delivery: "DISPATCHED" as const,
      agentType: { in: ["VOICE_AI" as const, "VOICE_PRERECORDED" as const] },
      providerRef: { not: null },
      contactedAt: { gt: ago(DAY_MS), lt: ago(NO_RESULT_MINUTES * 60_000) }
    };
    const [lastTick, autoPaused, errors, lastHour, noResults, lateSyncs] = await Promise.all([
      prisma.engineEvent.findFirst({
        where: { kind: "TICK_COMPLETED" },
        orderBy: { at: "desc" },
        select: { at: true }
      }),
      prisma.campaign.findMany({
        where: { status: "PAUSED", pauseReason: "AUTO_ERROR_THRESHOLD" },
        select: { id: true, name: true, updatedAt: true },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.engineEvent.groupBy({
        by: ["channel"],
        where: {
          kind: "DISPATCH_FAILED",
          at: { gt: ago(HOUR_MS) },
          payload: { path: ["errorClass"], equals: "SYSTEM_ERROR" }
        },
        _count: { _all: true }
      }),
      prisma.accountContactLog.groupBy({
        by: ["agentType", "delivery"],
        where: {
          ...attempts,
          delivery: { in: ["DELIVERED", "FAILED"] },
          contactedAt: { gt: ago(HOUR_MS), lte: now }
        },
        _count: { _all: true }
      }),
      prisma.accountContactLog.aggregate({
        where: waiting,
        _count: { _all: true },
        _min: { contactedAt: true }
      }),
      prisma.portfolio.findMany({
        where: {
          ...livePortfolio,
          createdAt: { lt: ago(SYNC_LATE_HOURS * HOUR_MS) },
          OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: ago(SYNC_LATE_HOURS * HOUR_MS) } }],
          campaignLinks: { some: { campaign: inFlightCampaign } }
        },
        select: { id: true, name: true, lastSyncedAt: true },
        orderBy: { name: "asc" }
      })
    ]);

    const tally = (rows: typeof byChannel | typeof lastHour): OpsChannel[] => {
      const channels = new Map<string, OpsChannel>();
      for (const row of rows) {
        const c = channels.get(row.agentType) ?? {
          channel: row.agentType,
          total: 0,
          delivered: 0,
          failed: 0
        };
        c.total += row._count._all;
        if (row.delivery === "DELIVERED") c.delivered += row._count._all;
        if (row.delivery === "FAILED") c.failed += row._count._all;
        channels.set(row.agentType, c);
      }
      return [...channels.values()].sort((a, b) => b.total - a.total);
    };
    const channels = tally(byChannel);
    const sum = (key: "total" | "delivered" | "failed") => channels.reduce((n, c) => n + c[key], 0);
    const campaignCount = (match: (c: (typeof campaigns)[number]) => boolean) =>
      campaigns.filter(match).reduce((n, c) => n + c._count._all, 0);
    const series = new Array<number>(SERIES_DAYS).fill(0);
    for (const d of daily) {
      if (d.age >= 0 && d.age < SERIES_DAYS) series[SERIES_DAYS - 1 - d.age] = count(d.count);
    }
    const status = await callsStatus;

    return {
      schema: 1,
      ts: now.toISOString(),
      alerts: opsAlerts({
        now,
        engine: { ...deps.engine, lastTickAt: lastTick?.at ?? null },
        callsStatus: status,
        autoPaused,
        providerErrors: errors.map((e) => ({
          channel: e.channel ?? "unknown",
          count: e._count._all
        })),
        settledLastHour: tally(lastHour),
        noResults: { count: noResults._count._all, oldest: noResults._min.contactedAt },
        lateSyncs,
        paymentFailed: pastDue.map((p) => ({
          workspaceRef: p.workspaceRef,
          since: p.billingAccount.updatedAt
        }))
      }),
      calls_status: status,
      gestiones: {
        h24: sum("total"),
        delivered_24h: sum("delivered"),
        failed_24h: sum("failed"),
        engaged_24h: engaged,
        promises_24h: promises,
        channels_24h: channels,
        daily: series
      },
      recovered,
      campaigns: {
        active: campaignCount((c) => c.status === "ACTIVE"),
        paused: campaignCount(
          (c) => c.status === "PAUSED" && c.pauseReason !== "AUTO_ERROR_THRESHOLD"
        ),
        auto_paused: autoPaused.length,
        accounts,
        portfolios,
        synced_24h: synced
      },
      customers: {
        workspaces: count(workspaces[0]?.count),
        active_7d: active.length,
        billing: billingOn,
        paying: enrolled - pastDue.length,
        past_due: pastDue.length,
        used_7d_micro: count(used?._sum.amountMicro),
        currency: deps.billing?.currency ?? "USD"
      }
    };
  };
}
