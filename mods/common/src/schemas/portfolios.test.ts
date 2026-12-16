import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { syncAccountsInputSchema, updateAccountInputSchema } from "./portfolios.js";

const ROW = { externalId: "C001", fullName: "Ana García", outstandingBalance: 1000 };

describe("syncAccountsInputSchema", () => {
  it("accepts an empty batch in REPLACE mode (a snapshot with no accounts empties the portfolio)", () => {
    const result = syncAccountsInputSchema.safeParse({
      portfolioId: "p1",
      mode: "REPLACE",
      rows: []
    });
    assert.equal(result.success, true);
    assert.deepEqual(result.data?.rows, []);
  });

  for (const mode of ["APPEND_ONLY", "UPDATE_EXISTING"] as const) {
    it(`rejects an empty batch in ${mode} mode with an issue on rows`, () => {
      const result = syncAccountsInputSchema.safeParse({ portfolioId: "p1", mode, rows: [] });
      assert.equal(result.success, false);
      const issue = result.error?.issues[0];
      assert.deepEqual(issue?.path, ["rows"]);
      assert.equal(issue?.code, "too_small");
      assert.equal(
        issue?.message,
        `rows, exits and payments must not all be empty in ${mode} mode (only REPLACE accepts an empty batch)`
      );
    });

    it(`accepts a non-empty batch in ${mode} mode`, () => {
      assert.equal(
        syncAccountsInputSchema.safeParse({ portfolioId: "p1", mode, rows: [ROW] }).success,
        true
      );
    });
  }

  it("still exposes the object shape (the MCP tool registers syncAccountsInputSchema.shape)", () => {
    assert.deepEqual(Object.keys(syncAccountsInputSchema.shape).sort(), [
      "exits",
      "mode",
      "payments",
      "portfolioId",
      "rows"
    ]);
  });

  it("defaults exits to an empty array", () => {
    const result = syncAccountsInputSchema.safeParse({
      portfolioId: "p1",
      mode: "REPLACE",
      rows: [ROW]
    });
    assert.deepEqual(result.data?.exits, []);
  });

  it("leaves termsAmount and missedInstallments undefined when a row omits them (never 0)", () => {
    const result = syncAccountsInputSchema.safeParse({
      portfolioId: "p1",
      mode: "REPLACE",
      rows: [ROW]
    });
    assert.equal(result.data?.rows[0]?.termsAmount, undefined);
    assert.equal(result.data?.rows[0]?.missedInstallments, undefined);
  });

  const parseRow = (fields: Record<string, unknown>) =>
    syncAccountsInputSchema.safeParse({
      portfolioId: "p1",
      mode: "REPLACE",
      rows: [{ ...ROW, ...fields }]
    });

  it("keeps outstandingPrincipal", () => {
    assert.equal(parseRow({ outstandingPrincipal: 800 }).data?.rows[0]?.outstandingPrincipal, 800);
    assert.equal(parseRow({ outstandingPrincipal: 0 }).data?.rows[0]?.outstandingPrincipal, 0);
  });

  it("leaves outstandingPrincipal undefined when omitted", () => {
    assert.equal(parseRow({}).data?.rows[0]?.outstandingPrincipal, undefined);
  });

  it("rejects a negative or non-numeric outstandingPrincipal", () => {
    for (const outstandingPrincipal of [-1, "800"]) {
      assert.deepEqual(parseRow({ outstandingPrincipal }).error?.issues[0]?.path, [
        "rows",
        0,
        "outstandingPrincipal"
      ]);
    }
  });

  for (const mode of ["APPEND_ONLY", "UPDATE_EXISTING"] as const) {
    it(`accepts an exits-only batch in ${mode} mode`, () => {
      const result = syncAccountsInputSchema.safeParse({
        portfolioId: "p1",
        mode,
        rows: [],
        exits: [{ externalId: "C9", reason: "WRITTEN_OFF" }]
      });
      assert.equal(result.success, true);
    });
  }

  it("accepts a CAUGHT_UP exit with missedInstallments and termsAmount", () => {
    const result = syncAccountsInputSchema.safeParse({
      portfolioId: "p1",
      mode: "UPDATE_EXISTING",
      rows: [],
      exits: [{ externalId: "C9", reason: "CAUGHT_UP", missedInstallments: 3, termsAmount: 1500 }]
    });
    assert.equal(result.success, true);
  });

  function issuesFor(exits: unknown[], rows: unknown[] = []) {
    const result = syncAccountsInputSchema.safeParse({
      portfolioId: "p1",
      mode: "UPDATE_EXISTING",
      rows,
      exits
    });
    assert.equal(result.success, false);
    return result.error!.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
  }

  for (const reason of ["CAUGHT_UP", "PAID_OFF"] as const) {
    it(`requires missedInstallments and termsAmount on a ${reason} exit`, () => {
      assert.deepEqual(issuesFor([{ externalId: "C9", reason }]), [
        {
          path: "exits.0.missedInstallments",
          message: "required when reason is CAUGHT_UP or PAID_OFF"
        },
        { path: "exits.0.termsAmount", message: "required when reason is CAUGHT_UP or PAID_OFF" }
      ]);
    });

    it(`rejects zero values on a ${reason} exit`, () => {
      assert.deepEqual(
        issuesFor([{ externalId: "C9", reason, missedInstallments: 0, termsAmount: 0 }]),
        [
          { path: "exits.0.missedInstallments", message: "must be greater than 0" },
          { path: "exits.0.termsAmount", message: "must be greater than 0" }
        ]
      );
    });
  }

  it("rejects an unknown reason, including UNKNOWN", () => {
    for (const reason of ["UNKNOWN", "PAGADO"]) {
      assert.deepEqual(issuesFor([{ externalId: "C9", reason }]), [
        {
          path: "exits.0.reason",
          message: "reason must be one of CAUGHT_UP, PAID_OFF, WRITTEN_OFF, OTHER"
        }
      ]);
    }
  });

  it("rejects an externalId that appears in both rows and exits", () => {
    assert.deepEqual(issuesFor([{ externalId: "C001", reason: "OTHER" }], [ROW]), [
      { path: "exits.0.externalId", message: 'externalId "C001" appears in both rows and exits' }
    ]);
  });

  it("rejects an externalId that appears twice in exits", () => {
    assert.deepEqual(
      issuesFor([
        { externalId: "C9", reason: "OTHER" },
        { externalId: "C9", reason: "WRITTEN_OFF" }
      ]),
      [{ path: "exits.1.externalId", message: 'externalId "C9" appears twice in exits' }]
    );
  });

  describe("payments", () => {
    const PAYMENT = { paymentId: "PG-1", externalId: "LN001023", date: "2026-10-14", amount: 1500 };
    const parse = (payments: unknown[], fields: Record<string, unknown> = {}) =>
      syncAccountsInputSchema.safeParse({
        portfolioId: "p1",
        mode: "UPDATE_EXISTING",
        rows: [ROW],
        payments,
        ...fields
      });
    const issues = (result: ReturnType<typeof parse>) =>
      result.error?.issues.map((i) => ({ path: i.path.join("."), message: i.message }));

    it("accepts payments", () => {
      const payments = [PAYMENT, { ...PAYMENT, paymentId: "PG-2", amount: 0 }];
      assert.deepEqual(parse(payments).data?.payments, payments);
    });

    it("defaults to an empty array", () => {
      assert.deepEqual(
        syncAccountsInputSchema.parse({ portfolioId: "p1", mode: "REPLACE", rows: [ROW] }).payments,
        []
      );
    });

    it("accepts a payments-only batch outside REPLACE", () => {
      for (const mode of ["APPEND_ONLY", "UPDATE_EXISTING"]) {
        assert.equal(parse([PAYMENT], { rows: [], mode }).success, true);
      }
    });

    it("rejects a payments-only batch in REPLACE, which would archive every account", () => {
      assert.deepEqual(issues(parse([PAYMENT], { rows: [], mode: "REPLACE" })), [
        {
          path: "payments",
          message:
            "REPLACE with payments needs rows or exits (use UPDATE_EXISTING to send only payments)"
        }
      ]);
      const exits = [{ externalId: "C9", reason: "OTHER" }];
      assert.equal(parse([PAYMENT], { rows: [], exits, mode: "REPLACE" }).success, true);
    });

    it("rejects a repeated paymentId of one account, but not of two", () => {
      assert.deepEqual(issues(parse([PAYMENT, { ...PAYMENT, amount: 1 }])), [
        {
          path: "payments.1.paymentId",
          message: 'payment "PG-1" of "LN001023" appears twice in payments'
        }
      ]);
      assert.equal(parse([PAYMENT, { ...PAYMENT, externalId: "LN2" }]).success, true);
    });

    it("rejects a date that isn't a real calendar date", () => {
      for (const date of ["2026-13-01", "2026-02-30", "2026-10-14T00:00:00Z"]) {
        assert.deepEqual(issues(parse([{ ...PAYMENT, date }])), [
          { path: "payments.0.date", message: `invalid date "${date}" (use YYYY-MM-DD)` }
        ]);
      }
    });

    it("requires the four fields and a non-negative amount", () => {
      for (const field of ["paymentId", "externalId", "date", "amount"]) {
        const result = parse([{ ...PAYMENT, [field]: undefined }]);
        assert.deepEqual(result.error?.issues[0]?.path, ["payments", 0, field]);
      }
      assert.deepEqual(parse([{ ...PAYMENT, amount: -1 }]).error?.issues[0]?.path, [
        "payments",
        0,
        "amount"
      ]);
    });
  });
});

describe("updateAccountInputSchema", () => {
  const parse = (fields: Record<string, unknown>) =>
    updateAccountInputSchema.safeParse({ portfolioId: "p1", externalId: "LN-1", ...fields });
  const issue = (fields: Record<string, unknown>) => parse(fields).error?.issues[0];

  it("trims the fields, writes the phone in E.164 and keeps null as a cleared field", () => {
    assert.deepEqual(
      parse({ fullName: " Ana Pérez ", phone: " +1 (809) 555-0123 ", email: null }).data,
      {
        portfolioId: "p1",
        externalId: "LN-1",
        fullName: "Ana Pérez",
        phone: "+18095550123",
        email: null
      }
    );
  });

  it("leaves out the fields that weren't sent", () => {
    assert.deepEqual(Object.keys(parse({ email: "ana@email.com" }).data ?? {}).sort(), [
      "email",
      "externalId",
      "portfolioId"
    ]);
  });

  it("rejects a call with nothing to change", () => {
    assert.equal(issue({})?.message, "send at least one of fullName, phone or email");
  });

  for (const phone of ["809 301", ""]) {
    it(`rejects the phone "${phone}"`, () => {
      assert.deepEqual(issue({ phone })?.path, ["phone"]);
      assert.equal(
        issue({ phone })?.message,
        "must be a valid phone number with country code, e.g. +18091234567"
      );
    });
  }

  it("rejects an empty name and an invalid email under their own field", () => {
    assert.deepEqual(issue({ fullName: "  " })?.path, ["fullName"]);
    assert.deepEqual(issue({ email: "ana@" })?.path, ["email"]);
  });
});
