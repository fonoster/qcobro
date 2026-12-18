import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ValidationError } from "@qcobro/common";
import { checkSyncEntries, type AccountValues } from "./syncEntries.js";
import {
  planSync,
  type AccountsResult,
  type ExistingAccount,
  type ExitStatus
} from "./syncPlan.js";
import { promiseHoldUntil } from "./sync.js";
import {
  accountStays,
  checkPaymentEntries,
  planPayments,
  type PaymentAccount,
  type Stay,
  type StoredPayment
} from "./syncPayments.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-18T15:00:00Z");

const IN = (externalId: string, fields: Record<string, unknown> = {}) => ({
  externalId,
  status: "IN_PORTFOLIO",
  fullName: "María Pérez",
  outstandingBalance: 8500,
  outstandingPrincipal: 6000,
  phone: "+18095550123",
  ...fields
});
const OUT = (externalId: string, status: string) => ({ externalId, status });

const STORED: AccountValues = {
  fullName: "María Pérez",
  phone: "+18095550123",
  email: null,
  preferredLanguage: null,
  bestTimeToCall: null,
  customerSegment: null,
  principalAmount: null,
  outstandingPrincipal: 6000,
  termsAmount: null,
  termsFrequency: null,
  termsLength: null,
  outstandingBalance: 8500,
  daysPastDue: null,
  missedInstallments: null,
  lastPaymentDate: null,
  lastPaymentAmount: null,
  negotiationOptions: null
};

function active(externalId: string, values: Partial<AccountValues> = {}): ExistingAccount {
  return {
    id: `acc-${externalId}`,
    externalId,
    archivedAt: null,
    syncRejectedAt: null,
    contactCorrections: {},
    values: { ...STORED, ...values },
    latestExit: null
  };
}

function left(externalId: string, reason: ExitStatus | null, daysAgo = 1): ExistingAccount {
  const exitedAt = new Date(NOW.getTime() - daysAgo * DAY);
  return {
    ...active(externalId),
    archivedAt: exitedAt,
    latestExit: reason ? { id: `exit-${externalId}`, reason, exitedAt } : null
  };
}

function plan(
  entries: Record<string, unknown>[],
  existing: ExistingAccount[] = [],
  missing: "REMOVE" | "KEEP" = "KEEP"
) {
  return planSync(checkSyncEntries(entries), existing, missing, NOW);
}

/** `accounts.length` equals the counters an entry can land in plus the rejected entries. */
function assertSum(entries: unknown[], result: AccountsResult) {
  const a = result.accounts;
  const sum =
    a.created +
    a.updated +
    a.returned +
    a.corrected +
    a.unchanged +
    a.notFound +
    a.left.CAUGHT_UP +
    a.left.PAID_OFF +
    a.left.WRITTEN_OFF +
    a.left.OTHER +
    result.rejected.length;
  assert.equal(sum, entries.length);
}

const codes = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof ValidationError);
    return err.fieldErrors.map((e) => `${e.field}:${e.code}`);
  }
  assert.fail("expected the call to fail");
};

describe("portfolios.sync status table", () => {
  const rows: {
    name: string;
    entries: Record<string, unknown>[];
    existing: ExistingAccount[];
    counter: (r: AccountsResult) => number;
    effect: (p: ReturnType<typeof plan>) => void;
  }[] = [
    {
      name: "never seen + IN_PORTFOLIO is created",
      entries: [IN("A")],
      existing: [],
      counter: (r) => r.accounts.created,
      effect: (p) => assert.equal(p.creates[0].externalId, "A")
    },
    {
      name: "in the portfolio + IN_PORTFOLIO is replaced",
      entries: [IN("A", { outstandingBalance: 7000 })],
      existing: [active("A")],
      counter: (r) => r.accounts.updated,
      effect: (p) => assert.equal(p.updates[0].values.outstandingBalance, 7000)
    },
    {
      name: "left + IN_PORTFOLIO returns",
      entries: [IN("A")],
      existing: [left("A", "PAID_OFF", 30)],
      counter: (r) => r.accounts.returned,
      effect: (p) => assert.equal(p.returns[0].undo, false)
    },
    ...(["CAUGHT_UP", "PAID_OFF", "WRITTEN_OFF", "OTHER"] as const).map((status) => ({
      name: `in the portfolio + ${status} leaves`,
      entries: [OUT("A", status)],
      existing: [active("A")],
      counter: (r: AccountsResult) => r.accounts.left[status],
      effect: (p: ReturnType<typeof plan>) => assert.deepEqual(p.leaves[0].status, status)
    })),
    {
      name: "left as UNKNOWN + a leaving status is corrected, however late",
      entries: [OUT("A", "CAUGHT_UP")],
      existing: [left("A", "UNKNOWN", 60)],
      counter: (r) => r.accounts.corrected,
      effect: (p) => assert.equal(p.corrections[0].status, "CAUGHT_UP")
    },
    {
      name: "left with X + X changes nothing",
      entries: [OUT("A", "OTHER")],
      existing: [left("A", "OTHER")],
      counter: (r) => r.accounts.unchanged,
      effect: (p) => assert.equal(p.corrections.length, 0)
    },
    {
      name: "left with X + another within 7 days is corrected",
      entries: [OUT("A", "CAUGHT_UP")],
      existing: [left("A", "OTHER", 2)],
      counter: (r) => r.accounts.corrected,
      effect: (p) => assert.equal(p.corrections[0].status, "CAUGHT_UP")
    },
    {
      name: "left with X + another later changes nothing and warns",
      entries: [OUT("A", "CAUGHT_UP")],
      existing: [left("A", "OTHER", 30)],
      counter: (r) => r.accounts.unchanged,
      effect: (p) => {
        assert.equal(p.corrections.length, 0);
        assert.equal(p.result.warnings[0].code, "STATUS_NOT_CHANGED");
      }
    },
    {
      name: "archived without an exit + a leaving status changes nothing",
      entries: [OUT("A", "PAID_OFF")],
      existing: [left("A", null)],
      counter: (r) => r.accounts.unchanged,
      effect: (p) => assert.equal(p.result.warnings.length, 0)
    },
    {
      name: "never seen + a leaving status stores nothing",
      entries: [OUT("A", "WRITTEN_OFF")],
      existing: [],
      counter: (r) => r.accounts.notFound,
      effect: (p) => assert.equal(p.leaves.length + p.creates.length, 0)
    }
  ];

  for (const row of rows) {
    it(row.name, () => {
      const p = plan(row.entries, row.existing);
      assert.equal(row.counter(p.result), 1);
      row.effect(p);
      assertSum(row.entries, p.result);
    });
  }

  it("keeps the sum with every case in one call, rejected entries included", () => {
    const entries = [
      IN("new"),
      IN("kept"),
      IN("back"),
      OUT("paying", "PAID_OFF"),
      OUT("late", "CAUGHT_UP"),
      OUT("same", "OTHER"),
      OUT("ghost", "OTHER"),
      IN("bad", { outstandingBalance: -1 }),
      OUT("odd", "GONE")
    ];
    const existing = [
      active("kept"),
      left("back", "UNKNOWN", 3),
      active("paying"),
      left("late", "WRITTEN_OFF", 30),
      left("same", "OTHER"),
      active("bad"),
      active("missing")
    ];
    const p = plan(entries, existing, "REMOVE");
    assertSum(entries, p.result);
    assert.equal(p.result.rejected.length, 2);
    assert.equal(p.result.accounts.notListed, 1);
    assert.equal(p.result.accounts.left.UNKNOWN, 1);
    // kept, bad (held), new, back: paying and missing left.
    assert.equal(p.result.accounts.inPortfolio, 4);
  });
});

describe("portfolios.sync missing accounts", () => {
  it("REMOVE takes out the accounts not named, KEEP leaves them, both count them", () => {
    const existing = [active("A"), active("B")];
    const removed = plan([IN("A")], existing, "REMOVE");
    assert.deepEqual(
      removed.leaves.map((l) => [l.account.externalId, l.status]),
      [["B", "UNKNOWN"]]
    );
    assert.equal(removed.result.accounts.notListed, removed.result.accounts.left.UNKNOWN);

    const kept = plan([IN("A")], existing, "KEEP");
    assert.equal(kept.leaves.length, 0);
    assert.equal(kept.result.accounts.notListed, 1);
    assert.equal(kept.result.accounts.left.UNKNOWN, 0);
  });

  it("counts a rejected entry as named: its account stays and is held", () => {
    const p = plan([IN("A", { outstandingBalance: -5 })], [active("A")], "REMOVE");
    assert.equal(p.leaves.length, 0);
    assert.deepEqual(
      p.holds.map((a) => a.externalId),
      ["A"]
    );
    assert.deepEqual(p.result.rejected[0].errors, [
      {
        field: "outstandingBalance",
        code: "INVALID_VALUE",
        message: "outstandingBalance must be a number, 0 or more"
      }
    ]);
  });

  it("fails an empty REMOVE, and accepts one whose leaving entries name every account", () => {
    assert.deepEqual(
      codes(() => plan([], [active("A")], "REMOVE")),
      ["accounts:EMPTY_REMOVE"]
    );
    const p = plan([OUT("A", "PAID_OFF")], [active("A")], "REMOVE");
    assert.equal(p.result.accounts.left.PAID_OFF, 1);
  });

  it("warns about a large removal", () => {
    const existing = Array.from({ length: 20 }, (_, i) => active(`A${i}`));
    const p = plan([IN("A0")], existing, "REMOVE");
    const warning = p.result.warnings.find((w) => w.code === "LARGE_REMOVAL");
    assert.equal(warning?.count, 19);
  });
});

describe("portfolios.sync entry values", () => {
  it("rejects every entry of a duplicated externalId, compared after trimming", () => {
    const p = plan([IN("A"), IN(" A "), IN("B")]);
    assert.deepEqual(
      p.result.rejected.map((r) => [r.index, r.errors[0].code]),
      [
        [0, "DUPLICATE"],
        [1, "DUPLICATE"]
      ]
    );
    assert.equal(p.result.accounts.created, 1);
  });

  it("rejects missing required values and an unknown status", () => {
    const noName: Record<string, unknown> = IN("A");
    delete noName.fullName;
    const noPrincipal: Record<string, unknown> = IN("B");
    delete noPrincipal.outstandingPrincipal;
    const p = plan([noName, noPrincipal, { externalId: "C" }, OUT("D", "GONE")]);
    assert.deepEqual(
      p.result.rejected.map((r) => r.errors.map((e) => `${e.field}:${e.code}`)),
      [
        ["fullName:REQUIRED"],
        ["outstandingPrincipal:REQUIRED"],
        ["status:REQUIRED"],
        ["status:INVALID_VALUE"]
      ]
    );
  });

  it("accepts a null outstandingPrincipal and a leaving entry carrying a null balance", () => {
    const p = plan(
      [
        IN("A", { outstandingPrincipal: null }),
        { ...OUT("B", "PAID_OFF"), outstandingBalance: null }
      ],
      [active("B")]
    );
    assert.equal(p.result.rejected.length, 0);
    assert.equal(p.creates[0].values.outstandingPrincipal, null);
  });

  it("stores an omitted or unusable optional value as null and lists the dropped ones", () => {
    const p = plan([
      IN("A", { phone: "809-555-0123", email: "nope", lastPaymentDate: "2026-12-01" })
    ]);
    const { values } = p.creates[0];
    assert.equal(values.phone, null);
    assert.equal(values.email, null);
    assert.equal(values.daysPastDue, null);
    assert.equal(values.termsAmount, null);
    // A last payment date without its amount is dropped too.
    assert.equal(values.lastPaymentDate, null);
    const dropped = p.result.warnings.find((w) => w.code === "VALUE_DROPPED")!;
    assert.deepEqual(
      dropped.entries.map((e) => e.field),
      ["phone", "email", "lastPaymentDate"]
    );
    assert.ok(p.result.warnings.some((w) => w.code === "NO_CONTACT_DATA"));
  });

  it("normalizes a phone with its country code", () => {
    const p = plan([IN("A", { phone: "1 (809) 555-0123" })]);
    assert.equal(p.creates[0].values.phone, "+18095550123");
  });

  it("maps the new names to the stored columns", () => {
    const p = plan([
      IN("A", {
        originalPrincipal: 21000,
        installmentAmount: 2500,
        installmentFrequency: "MONTHLY",
        totalInstallments: 12,
        lastPaymentDate: "2026-12-01",
        lastPaymentAmount: 2500
      })
    ]);
    const { values } = p.creates[0];
    assert.deepEqual(
      [values.principalAmount, values.termsAmount, values.termsFrequency, values.termsLength],
      [21000, 2500, "MONTHLY", 12]
    );
    assert.equal(values.lastPaymentDate?.toISOString(), "2026-12-01T00:00:00.000Z");
  });

  it("warns when the principal is above the balance", () => {
    const p = plan([IN("A", { outstandingPrincipal: 9000 })]);
    assert.equal(p.result.warnings[0].code, "PRINCIPAL_ABOVE_BALANCE");
  });

  it("fails the call when a field is unusable in most entries that carry it", () => {
    const national = Array.from({ length: 300 }, (_, i) => IN(`A${i}`, { phone: "809-555-0123" }));
    assert.deepEqual(
      codes(() => plan(national)),
      ["phone:FIELD_UNUSABLE"]
    );

    const text = Array.from({ length: 12 }, (_, i) => IN(`A${i}`, { outstandingBalance: "8500" }));
    assert.deepEqual(
      codes(() => plan(text)),
      ["outstandingBalance:FIELD_UNUSABLE"]
    );

    const few = national.map((e, i) => (i < 3 ? e : { ...e, phone: "+18095550123" }));
    const p = plan(few);
    assert.equal(p.result.accounts.created, 300);
    assert.equal(p.result.warnings.find((w) => w.code === "VALUE_DROPPED")?.count, 3);
  });

  it("caps a warning's entries at 100 and keeps the full count", () => {
    const entries = Array.from({ length: 150 }, (_, i) => IN(`A${i}`, { phone: null }));
    const warning = plan(entries).result.warnings.find((w) => w.code === "NO_CONTACT_DATA")!;
    assert.equal(warning.count, 150);
    assert.equal(warning.entries.length, 100);
  });
});

describe("portfolios.sync replaces an account", () => {
  it("empties the values the entry omits and counts them in cleared", () => {
    const p = plan([IN("A")], [active("A", { daysPastDue: 12, termsAmount: 0 })]);
    assert.equal(p.updates[0].values.daysPastDue, null);
    assert.equal(p.updates[0].values.termsAmount, null);
    assert.deepEqual(p.result.accounts.cleared, { daysPastDue: 1, installmentAmount: 1 });
  });

  it("keeps a hand-corrected phone while the entry omits it", () => {
    const corrected = {
      ...active("A", { phone: "+18095550199" }),
      contactCorrections: { phone: "+18095550123" }
    };
    const p = plan([IN("A", { phone: undefined })], [corrected]);
    assert.equal(p.updates.length, 0);
    assert.equal(p.result.accounts.cleared.phone, undefined);
  });

  it("writes nothing for an entry that changes nothing, unless the account is held", () => {
    assert.equal(plan([IN("A")], [active("A")]).updates.length, 0);
    const held = { ...active("A"), syncRejectedAt: new Date() };
    assert.equal(plan([IN("A")], [held]).updates.length, 1);
  });

  it("counts an entry identical to the stored account as unchanged, not updated", () => {
    const same = plan([IN("A")], [active("A")]).result.accounts;
    assert.deepEqual([same.updated, same.unchanged], [0, 1]);
    const changed = plan([IN("A", { outstandingBalance: 1 })], [active("A")]).result.accounts;
    assert.deepEqual([changed.updated, changed.unchanged], [1, 0]);
    const held = plan([IN("A")], [{ ...active("A"), syncRejectedAt: new Date() }]).result.accounts;
    assert.deepEqual([held.updated, held.unchanged], [1, 0]);
  });

  it("undoes an UNKNOWN exit within 7 days and starts a new stay otherwise", () => {
    const undo = (account: ExistingAccount) => plan([IN("A")], [account]).returns[0].undo;
    assert.equal(undo(left("A", "UNKNOWN", 2)), true);
    assert.equal(undo(left("A", "UNKNOWN", 8)), false);
    assert.equal(undo(left("A", "OTHER", 2)), false);
    assert.equal(undo(left("A", null)), false);
  });
});

describe("portfolios.sync hold for a moved promise", () => {
  // A promised date is stored as midnight UTC of that date.
  const TZ = "America/Santo_Domingo";
  const now = new Date("2026-12-18T15:00:00Z"); // 11:00 local, Dec 18

  it("holds a promise due today until the end of today in the workspace timezone", () => {
    const until = promiseHoldUntil(new Date("2026-12-18T00:00:00Z"), now, TZ);
    assert.equal(until?.toISOString(), "2026-12-19T04:00:00.000Z");
  });

  it("holds a promise due in 3 days until the end of that date", () => {
    const until = promiseHoldUntil(new Date("2026-12-21T00:00:00Z"), now, TZ);
    assert.equal(until?.toISOString(), "2026-12-22T04:00:00.000Z");
  });

  it("doesn't hold for a promise already past its date", () => {
    assert.equal(promiseHoldUntil(new Date("2026-12-17T00:00:00Z"), now, TZ), null);
  });
});

describe("portfolios.sync recent payments", () => {
  const TZ = "America/Santo_Domingo";
  const TODAY = "2026-12-18"; // NOW is 11:00 local on Dec 18
  const ago = (days: number) =>
    new Date(Date.parse(`${TODAY}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
  const PAY = (externalId: string, paymentId: string, date: string, amount = 2500) => ({
    externalId,
    paymentId,
    date,
    amount
  });
  const VOID = (externalId: string, paymentId: string) => ({ externalId, paymentId, voided: true });
  const account = (externalId: string, stays: Stay[] = [{ from: ago(120), to: TODAY }]) => ({
    id: `acc-${externalId}`,
    externalId,
    stays
  });
  const storedPayment = (
    accountId: string,
    paymentId: string,
    date: string | null,
    amount: number | null = 2500,
    voidedAt: Date | null = null
  ): StoredPayment => ({
    id: `pay-${paymentId}`,
    portfolioAccountId: accountId,
    paymentId,
    date: date === null ? null : new Date(`${date}T00:00:00Z`),
    amount,
    voidedAt
  });

  /** Plans the payments and checks the Contract's sum on every result. */
  function pay(
    entries: Record<string, unknown>[],
    accounts: PaymentAccount[] = [account("A")],
    stored: StoredPayment[] = []
  ) {
    const p = planPayments(checkPaymentEntries(entries, TODAY), accounts, stored, TODAY);
    const r = p.result;
    const sum =
      r.created +
      r.updated +
      r.voided +
      r.unchanged +
      r.ignored.UNKNOWN_ACCOUNT +
      r.ignored.OUTSIDE_STAY +
      r.ignored.TOO_OLD +
      r.ignored.VOIDED +
      p.rejected.length;
    assert.equal(sum, entries.length, JSON.stringify(r));
    return p;
  }

  it("stores a payment in the stay, and ignores one outside it, unknown or too old", () => {
    const a = account("A", [{ from: ago(60), to: ago(10) }]);
    const p = pay(
      [
        PAY("A", "in", ago(20)),
        PAY("A", "before", ago(61)),
        PAY("A", "after", ago(9)),
        PAY("Z", "unknown", ago(20)),
        PAY("B", "day90", ago(90)),
        PAY("B", "day91", ago(91))
      ],
      [a, account("B")]
    );
    assert.deepEqual(
      p.creates.map((c) => c.paymentId),
      ["in", "day90"]
    );
    assert.deepEqual(p.result.ignored, {
      UNKNOWN_ACCOUNT: 1,
      OUTSIDE_STAY: 2,
      TOO_OLD: 1,
      VOIDED: 0
    });
    assert.equal(p.result.created, 2);
  });

  it("keeps the stored date when a correction falls outside every stay", () => {
    const a = account("A", [{ from: ago(30), to: ago(10) }]);
    const p = pay([PAY("A", "RC-1", ago(5))], [a], [storedPayment(a.id, "RC-1", ago(20))]);
    assert.equal(p.result.ignored.OUTSIDE_STAY, 1);
    assert.deepEqual(p.updates, []);
  });

  it("counts a resent payment unchanged, and another amount updated", () => {
    const stored = [storedPayment("acc-A", "RC-1", ago(3), 2500)];
    assert.equal(pay([PAY("A", "RC-1", ago(3), 2500)], undefined, stored).result.unchanged, 1);
    const p = pay([PAY("A", "RC-1", ago(3), 3000)], undefined, stored);
    assert.equal(p.result.updated, 1);
    assert.deepEqual(p.updates, [{ id: "pay-RC-1", date: ago(3), amount: 3000 }]);
  });

  it("refuses to correct a payment whose stored date is past the 90 days", () => {
    const stored = [storedPayment("acc-A", "RC-1", ago(95))];
    const p = pay([PAY("A", "RC-1", ago(3))], undefined, stored);
    assert.equal(p.result.ignored.TOO_OLD, 1);
    assert.deepEqual(p.updates, []);
  });

  it("voids a stored payment, and a voided payment stays voided", () => {
    const stored = [storedPayment("acc-A", "RC-1", ago(3))];
    const voided = pay([VOID("A", "RC-1")], undefined, stored);
    assert.equal(voided.result.voided, 1);
    assert.deepEqual(voided.voids, ["pay-RC-1"]);

    const after = [storedPayment("acc-A", "RC-1", ago(3), 2500, new Date())];
    const resent = pay([PAY("A", "RC-1", ago(3))], undefined, after);
    assert.equal(resent.result.ignored.VOIDED, 1);
    assert.equal(pay([VOID("A", "RC-1")], undefined, after).result.unchanged, 1);
  });

  it("stores a void that arrives before its payment, and ignores the payment after it", () => {
    const p = pay([VOID("A", "RC-1")]);
    assert.equal(p.result.voided, 1);
    assert.deepEqual(p.creates, [
      {
        portfolioAccountId: "acc-A",
        paymentId: "RC-1",
        date: null,
        amount: null,
        voided: true,
        source: "CLIENT"
      }
    ]);
    const stored = [storedPayment("acc-A", "RC-1", null, null, new Date())];
    assert.equal(pay([PAY("A", "RC-1", ago(3))], undefined, stored).result.ignored.VOIDED, 1);
  });

  it("tests a void on the stored date: one past the 90 days is TOO_OLD", () => {
    const stored = [storedPayment("acc-A", "RC-1", ago(95))];
    const p = pay([VOID("A", "RC-1")], undefined, stored);
    assert.equal(p.result.ignored.TOO_OLD, 1);
    assert.deepEqual(p.voids, []);
  });

  it("lets a void win over its payment in one call, and counts identical repeats once", () => {
    const p = pay([PAY("A", "RC-1", ago(3)), VOID("A", "RC-1")]);
    assert.equal(p.result.voided, 1);
    assert.equal(p.result.ignored.VOIDED, 1);
    assert.equal(p.creates.length, 1);
    assert.equal(p.creates[0].voided, true);

    const twice = pay([PAY("A", "RC-2", ago(3)), PAY("A", "RC-2", ago(3))]);
    assert.equal(twice.creates.length, 1);
    assert.deepEqual([twice.result.created, twice.result.unchanged], [1, 1]);
  });

  it("rejects every entry of one paymentId sent with two amounts, and saves the rest", () => {
    const p = pay([
      PAY("A", "RC-1", ago(3), 2500),
      PAY("A", "RC-1", ago(3), 3000),
      PAY("A", "RC-2", ago(3))
    ]);
    assert.deepEqual(
      p.rejected.map((r) => [r.list, r.index, r.paymentId, r.errors[0].code]),
      [
        ["recentPayments", 0, "RC-1", "DUPLICATE"],
        ["recentPayments", 1, "RC-1", "DUPLICATE"]
      ]
    );
    assert.deepEqual(
      p.creates.map((c) => c.paymentId),
      ["RC-2"]
    );
  });

  it("rejects a payment dated tomorrow as FUTURE_DATE, and saves the rest", () => {
    const tomorrow = new Date(Date.parse(`${TODAY}T00:00:00Z`) + DAY).toISOString().slice(0, 10);
    const p = pay([PAY("A", "RC-1", tomorrow), PAY("A", "RC-2", TODAY)]);
    assert.deepEqual(
      p.rejected.map((r) => r.errors.map((e) => `${e.field}:${e.code}`)),
      [["date:FUTURE_DATE"]]
    );
    assert.equal(p.result.created, 1);
  });

  it("rejects a missing or unusable value with its code", () => {
    const p = pay([
      { externalId: "A", date: ago(3), amount: 10 },
      { externalId: "A", paymentId: "RC-1" },
      { externalId: "A", paymentId: "RC-2", date: ago(3), amount: 0 },
      { externalId: "A", paymentId: "RC-3", date: "2026-02-30", amount: 10 },
      { externalId: "A", paymentId: "RC-4", date: ago(3), amount: "2500" },
      { externalId: "A", paymentId: "RC-5", voided: "yes" },
      { externalId: "A", paymentId: 7, date: ago(3), amount: 10 },
      { externalId: "A", paymentId: "RC-6", date: "bad", amount: "bad", voided: true }
    ]);
    assert.deepEqual(
      p.rejected.map((r) => r.errors.map((e) => `${e.field}:${e.code}`)),
      [
        ["paymentId:REQUIRED"],
        ["date:REQUIRED", "amount:REQUIRED"],
        ["amount:INVALID_VALUE"],
        ["date:INVALID_VALUE"],
        ["amount:INVALID_VALUE"],
        ["voided:INVALID_VALUE"],
        ["paymentId:INVALID_VALUE"]
      ]
    );
    // A void ignores its date and amount.
    assert.equal(p.result.voided, 1);
  });

  it("stores a console- payment with source CONSOLE", () => {
    const p = pay([PAY("A", "console-1", ago(3)), PAY("A", "RC-1", ago(3))]);
    assert.deepEqual(
      p.creates.map((c) => c.source),
      ["CONSOLE", "CLIENT"]
    );
  });

  describe("stays", () => {
    const at = (date: string, hour = 15) =>
      new Date(`${date}T${String(hour).padStart(2, "0")}:00:00Z`);
    const exit = (reason: ExitStatus, exitedAt: string, reenteredAt: string | null = null) => ({
      reason,
      exitedAt: at(exitedAt),
      reenteredAt: reenteredAt === null ? null : at(reenteredAt)
    });

    it("runs from the day the account entered to today while it is in", () => {
      const stays = accountStays({ createdAt: at(ago(30)), archivedAt: null, exits: [] }, NOW, TZ);
      assert.deepEqual(stays, [{ from: ago(30), to: TODAY }]);
    });

    it("ends on the local day of the exit, today included for one that left in this call", () => {
      const stays = accountStays(
        { createdAt: at(ago(30)), archivedAt: NOW, exits: [exit("PAID_OFF", TODAY)] },
        NOW,
        TZ
      );
      assert.deepEqual(stays, [{ from: ago(30), to: TODAY }]);
    });

    it("keeps one stay across an UNKNOWN exit undone within 7 days, and splits it otherwise", () => {
      const undone = accountStays(
        { createdAt: at(ago(30)), archivedAt: null, exits: [exit("UNKNOWN", ago(5), ago(3))] },
        NOW,
        TZ
      );
      assert.deepEqual(undone, [{ from: ago(30), to: TODAY }]);
      const notUndone = accountStays(
        { createdAt: at(ago(30)), archivedAt: null, exits: [exit("OTHER", ago(5), ago(3))] },
        NOW,
        TZ
      );
      assert.deepEqual(notUndone, [
        { from: ago(30), to: ago(5) },
        { from: ago(3), to: TODAY }
      ]);
    });

    it("ends an UNKNOWN exit not yet undone on its day", () => {
      const stays = accountStays(
        { createdAt: at(ago(30)), archivedAt: at(ago(2)), exits: [exit("UNKNOWN", ago(2))] },
        NOW,
        TZ
      );
      assert.deepEqual(stays, [{ from: ago(30), to: ago(2) }]);
    });

    it("ends at archivedAt for an account archived before exits were recorded", () => {
      const stays = accountStays(
        { createdAt: at(ago(30)), archivedAt: at(ago(4)), exits: [] },
        NOW,
        TZ
      );
      assert.deepEqual(stays, [{ from: ago(30), to: ago(4) }]);
    });

    it("gives an account created at 23:59:59 local a stay on that day", () => {
      // 03:59:59 UTC on Dec 18 is 23:59:59 on Dec 17 in Santo Domingo.
      const createdAt = new Date("2026-12-18T03:59:59.999Z");
      const stays = accountStays({ createdAt, archivedAt: null, exits: [] }, createdAt, TZ);
      assert.deepEqual(stays, [{ from: "2026-12-17", to: "2026-12-17" }]);
    });

    it("reads the day in the workspace timezone", () => {
      // 02:00 UTC on Dec 18 is still Dec 17 in Santo Domingo.
      const stays = accountStays(
        { createdAt: new Date("2026-12-18T02:00:00Z"), archivedAt: null, exits: [] },
        NOW,
        TZ
      );
      assert.deepEqual(stays, [{ from: "2026-12-17", to: TODAY }]);
    });
  });
});
