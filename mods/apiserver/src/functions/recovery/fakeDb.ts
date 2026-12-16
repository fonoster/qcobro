// Test support: an in-memory stand-in for the Prisma calls the recovery functions make.
// Not a test file itself (no `.test.ts`), so the runner only loads it through the tests.
type Row = Record<string, unknown>;

/** Matches a stored row against the subset of Prisma `where` syntax these functions use. */
export function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === undefined) return true;
    if (cond === null) return value === null || value === undefined;
    if (cond instanceof Date) return value instanceof Date && value.getTime() === cond.getTime();
    if (Array.isArray(cond)) return false;
    if (typeof cond === "object") {
      const c = cond as Row;
      if ("in" in c) return (c.in as unknown[]).includes(value);
      if ("has" in c) return (value as unknown[]).includes(c.has);
      if ("gte" in c || "lt" in c || "lte" in c) {
        const t = (value as Date).getTime();
        if (c.gte && t < (c.gte as Date).getTime()) return false;
        if (c.lt && t >= (c.lt as Date).getTime()) return false;
        if (c.lte && t > (c.lte as Date).getTime()) return false;
        return true;
      }
      return matches((value ?? {}) as Row, c);
    }
    return value === cond;
  });
}

export function settingsClient(timezone = "America/Santo_Domingo", currency = "DOP") {
  const row = {
    workspaceRef: "ws",
    timezone,
    currency,
    locale: "es-DO",
    createdAt: new Date(),
    updatedAt: new Date()
  };
  return {
    workspaceSettings: {
      findUnique: async () => row,
      upsert: async () => row
    }
  };
}

const byDateDesc = (a: Row, b: Row) => (b.date as Date).getTime() - (a.date as Date).getTime();
const byExitedDesc = (a: Row, b: Row) =>
  (b.exitedAt as Date).getTime() - (a.exitedAt as Date).getTime();

const byDay = (a: Row, b: Row) => (a.day as Date).getTime() - (b.day as Date).getTime();

/** A read client over seeded payments, exits, accounts and daily principals. */
export function readClient(seed: {
  payments?: Row[];
  exits?: Row[];
  accounts?: Row[];
  dailyPrincipals?: Row[];
}) {
  const accounts = seed.accounts ?? [];
  const dailyPrincipals = seed.dailyPrincipals ?? [];
  const payments = seed.payments ?? [];
  const exits = seed.exits ?? [];
  const page = <T>(rows: T[], args: { take?: number; skip?: number }) =>
    rows.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? rows.length));
  return {
    payment: {
      findMany: async (args: { where: Row; take?: number; skip?: number }) =>
        page(payments.filter((p) => matches(p, args.where)).sort(byDateDesc), args),
      count: async (args: { where: Row }) => payments.filter((p) => matches(p, args.where)).length
    },
    accountExit: {
      findMany: async (args: { where: Row; take?: number; skip?: number }) =>
        page(exits.filter((e) => matches(e, args.where)).sort(byExitedDesc), args),
      count: async (args: { where: Row }) => exits.filter((e) => matches(e, args.where)).length
    },
    portfolioAccount: {
      count: async (args: { where: Row }) => accounts.filter((a) => matches(a, args.where)).length
    },
    portfolioDailyPrincipal: {
      findMany: async (args: { where: Row }) =>
        dailyPrincipals.filter((d) => matches(d, args.where)).sort(byDay)
    },
    ...settingsClient()
  };
}

let seq = 0;

/** A Payment row as Prisma returns it, with the relations the read functions include. */
export function payment(fields: Row = {}): Row {
  const id = `pay-${++seq}`;
  return {
    id,
    portfolioId: "p1",
    portfolioAccountId: `acc-${id}`,
    portfolio: { workspaceRef: "ws" },
    portfolioAccount: { externalId: `C-${id}`, fullName: "Ana Pérez" },
    paymentId: `PG-${id}`,
    date: new Date("2026-10-15T00:00:00Z"),
    amount: 1000,
    hasGestion: true,
    lastTouchAgentType: "VOICE_AI",
    lastTouchOutcome: "PAYMENT_PROMISE",
    daysSinceLastTouch: 1,
    campaignIds: [],
    context: {
      hasGestion: true,
      touches: 1,
      activeCampaigns: [],
      lastTouch: null,
      daysSinceLastTouch: 1
    },
    ...fields
  };
}
