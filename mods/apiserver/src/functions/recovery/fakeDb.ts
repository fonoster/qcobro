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
        if (!(value instanceof Date)) return false;
        const t = value.getTime();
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

const byExitedDesc = (a: Row, b: Row) =>
  (b.exitedAt as Date).getTime() - (a.exitedAt as Date).getTime();

const byDay = (a: Row, b: Row) => (a.day as Date).getTime() - (b.day as Date).getTime();

export interface ReadSeed {
  payments?: Row[];
  gestiones?: Row[];
  promises?: Row[];
  exits?: Row[];
  accounts?: Row[];
  dailyPrincipals?: Row[];
}

/** A read client over seeded payments, gestiones, promises, exits, accounts and principals. */
export function readClient(seed: ReadSeed) {
  const payments = seed.payments ?? [];
  const gestiones = seed.gestiones ?? [];
  const promises = seed.promises ?? [];
  const accounts = seed.accounts ?? [];
  const dailyPrincipals = seed.dailyPrincipals ?? [];
  const exits = seed.exits ?? [];
  const page = <T>(rows: T[], args: { take?: number; skip?: number }) =>
    rows.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? rows.length));
  const unread = async () => {
    throw new Error("Recovery estimates are never read");
  };
  return {
    // The old estimates: any read fails the test.
    recovery: { findMany: unread, count: unread },
    payment: {
      findMany: async (args: { where: Row }) => payments.filter((p) => matches(p, args.where))
    },
    accountContactLog: {
      findMany: async (args: { where: Row }) => gestiones.filter((g) => matches(g, args.where))
    },
    paymentPromise: {
      findMany: async (args: { where: Row }) => promises.filter((p) => matches(p, args.where))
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
const nextId = (prefix: string) => `${prefix}-${++seq}`;

/**
 * Builds portfolios, accounts, payments, gestiones and promises with the relations the read
 * functions select, so a test states only what matters to it.
 */
export function world() {
  const seed = { payments: [] as Row[], gestiones: [] as Row[], promises: [] as Row[] };
  const portfolios = new Map<string, Row>();

  const portfolio = (id: string, clientId = "client-1", workspaceRef = "ws") => {
    const row = { id, clientId, workspaceRef };
    portfolios.set(id, row);
    return row;
  };

  const account = (portfolioId: string, externalId: string, fields: Row = {}): Row => ({
    id: nextId("acc"),
    portfolioId,
    externalId,
    fullName: "Ana Pérez",
    createdAt: new Date("2026-01-01T12:00:00Z"),
    archivedAt: null,
    exits: [],
    portfolio: portfolios.get(portfolioId) ?? portfolio(portfolioId),
    ...fields
  });

  const payment = (acc: Row, fields: { date: string; amount: number } & Row): Row => {
    const { date, ...rest } = fields;
    const row = {
      id: nextId("pay"),
      portfolioId: acc.portfolioId,
      portfolioAccountId: acc.id,
      paymentId: nextId("RC"),
      source: "CLIENT",
      voidedAt: null,
      createdAt: new Date(`${date}T20:00:00Z`),
      portfolio: acc.portfolio,
      portfolioAccount: acc,
      ...rest,
      date: new Date(`${date}T00:00:00Z`)
    };
    seed.payments.push(row);
    return row;
  };

  const gestion = (acc: Row, fields: { contactedAt: string } & Row = { contactedAt: "" }) => {
    const { contactedAt, ...rest } = fields;
    const row: Row = {
      id: nextId("log"),
      portfolioAccountId: acc.id,
      campaignId: null,
      campaign: null,
      agentType: "VOICE_AI",
      delivery: "DELIVERED",
      path: "ENGAGED",
      outcome: null,
      portfolioAccount: acc,
      ...rest,
      contactedAt: new Date(contactedAt)
    };
    seed.gestiones.push(row);
    return row;
  };

  const promise = (log: Row, fields: { dueDate: string } & Row): Row => {
    const { dueDate, ...rest } = fields;
    const row = {
      id: nextId("promise"),
      contactLogId: log.id,
      contactLog: log,
      portfolioAccountId: log.portfolioAccountId,
      status: "PENDING",
      ...rest,
      dueDate: new Date(`${dueDate}T00:00:00Z`)
    };
    seed.promises.push(row);
    return row;
  };

  const client = (extra: ReadSeed = {}) => readClient({ ...seed, ...extra });

  return { portfolio, account, payment, gestion, promise, client, seed };
}
