import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { portfolioSyncInputSchema } from "./portfolioSync.js";
import { ValidationError } from "../errors/ValidationError.js";
import { withErrorHandlingAndValidation } from "../utils/withErrorHandlingAndValidation.js";

const VALID = {
  portfolioId: "p1",
  missingAccounts: "REMOVE",
  accounts: [
    {
      externalId: "PR-000123",
      status: "IN_PORTFOLIO",
      fullName: "María Pérez",
      outstandingBalance: 8500,
      outstandingPrincipal: 21000,
      phone: "+18095550123"
    },
    { externalId: "PR-000124", status: "CAUGHT_UP" }
  ]
};

/** The field errors the shape schema reports, as ValidationError puts them on the wire. */
function fieldErrors(input: unknown) {
  const result = portfolioSyncInputSchema.safeParse(input);
  assert.equal(result.success, false);
  return new ValidationError(result.error!).fieldErrors.map(({ field, code }) => ({ field, code }));
}

describe("portfolioSyncInputSchema", () => {
  it("accepts a call and passes the entries through unchanged", () => {
    const result = portfolioSyncInputSchema.safeParse(VALID);
    assert.equal(result.success, true);
    assert.deepEqual(result.data, VALID);
  });

  it("answers a missing missingAccounts with REQUIRED and its message", () => {
    const input: Record<string, unknown> = { ...VALID };
    delete input.missingAccounts;
    const result = portfolioSyncInputSchema.safeParse(input);
    const [error] = new ValidationError(result.error!).fieldErrors;
    assert.deepEqual(error, {
      field: "missingAccounts",
      code: "REQUIRED",
      message: "missingAccounts is required: REMOVE or KEEP"
    });
  });

  it("answers every missing top-level key with REQUIRED", () => {
    assert.deepEqual(fieldErrors({}), [
      { field: "portfolioId", code: "REQUIRED" },
      { field: "missingAccounts", code: "REQUIRED" },
      { field: "accounts", code: "REQUIRED" }
    ]);
  });

  it("answers a value out of range with INVALID_VALUE", () => {
    assert.deepEqual(fieldErrors({ ...VALID, missingAccounts: "REPLACE" }), [
      { field: "missingAccounts", code: "INVALID_VALUE" }
    ]);
    assert.deepEqual(fieldErrors({ ...VALID, accounts: "all" }), [
      { field: "accounts", code: "INVALID_VALUE" }
    ]);
    assert.deepEqual(fieldErrors({ ...VALID, accounts: [42] }), [
      { field: "accounts.0", code: "INVALID_VALUE" }
    ]);
    assert.deepEqual(fieldErrors({ ...VALID, dryRun: "yes" }), [
      { field: "dryRun", code: "INVALID_VALUE" }
    ]);
    assert.deepEqual(fieldErrors("call"), [{ field: "root", code: "INVALID_VALUE" }]);
  });

  it("answers an unknown key, at the top or in an entry, with UNKNOWN_FIELD", () => {
    assert.deepEqual(fieldErrors({ ...VALID, mode: "REPLACE" }), [
      { field: "mode", code: "UNKNOWN_FIELD" }
    ]);
    const accounts = [{ ...VALID.accounts[0], termsAmount: 2500, daysPastdue: 3 }];
    assert.deepEqual(fieldErrors({ ...VALID, accounts }), [
      { field: "accounts.0.termsAmount", code: "UNKNOWN_FIELD" },
      { field: "accounts.0.daysPastdue", code: "UNKNOWN_FIELD" }
    ]);
  });

  it("requires a non-empty externalId on every entry", () => {
    assert.deepEqual(fieldErrors({ ...VALID, accounts: [{ status: "PAID_OFF" }] }), [
      { field: "accounts.0.externalId", code: "REQUIRED" }
    ]);
    assert.deepEqual(fieldErrors({ ...VALID, accounts: [{ externalId: "  " }] }), [
      { field: "accounts.0.externalId", code: "INVALID_VALUE" }
    ]);
  });

  it("leaves entry values to the sync: a bad balance or status passes the shape", () => {
    const accounts = [
      { externalId: "A", status: "IN_PORTFOLIO", outstandingBalance: "8500" },
      { externalId: "B", status: "GONE", outstandingBalance: null }
    ];
    assert.equal(portfolioSyncInputSchema.safeParse({ ...VALID, accounts }).success, true);
  });

  describe("recentPayments", () => {
    const payment = {
      externalId: "PR-000124",
      paymentId: "RC-88120",
      date: "2026-12-16",
      amount: 2500
    };

    it("accepts payments, a void with only its ids, and passes them through unchanged", () => {
      const recentPayments = [
        payment,
        { externalId: "PR-000117", paymentId: "RC-88031", voided: true }
      ];
      const result = portfolioSyncInputSchema.safeParse({ ...VALID, recentPayments });
      assert.equal(result.success, true);
      assert.deepEqual(result.data, { ...VALID, recentPayments });
    });

    it("answers an unknown key in a payment with UNKNOWN_FIELD", () => {
      assert.deepEqual(fieldErrors({ ...VALID, recentPayments: [{ ...payment, paidAt: "x" }] }), [
        { field: "recentPayments.0.paidAt", code: "UNKNOWN_FIELD" }
      ]);
    });

    it("answers a list that isn't one of objects, or a payment without externalId", () => {
      assert.deepEqual(fieldErrors({ ...VALID, recentPayments: "all" }), [
        { field: "recentPayments", code: "INVALID_VALUE" }
      ]);
      assert.deepEqual(fieldErrors({ ...VALID, recentPayments: [7] }), [
        { field: "recentPayments.0", code: "INVALID_VALUE" }
      ]);
      assert.deepEqual(fieldErrors({ ...VALID, recentPayments: [{ paymentId: "RC-1" }] }), [
        { field: "recentPayments.0.externalId", code: "REQUIRED" }
      ]);
    });

    it("leaves payment values to the sync: a text amount or a missing paymentId passes", () => {
      const recentPayments = [
        { externalId: "A", paymentId: "RC-1", date: "2026-12-16", amount: "2500" },
        { externalId: "B", voided: "yes" }
      ];
      assert.equal(portfolioSyncInputSchema.safeParse({ ...VALID, recentPayments }).success, true);
    });
  });

  it("never reports the validator's own codes", async () => {
    const run = withErrorHandlingAndValidation(async () => "ran", portfolioSyncInputSchema);
    await assert.rejects(run({ accounts: [{ fullName: 1, x: 1 }] }), (err: ValidationError) => {
      assert.ok(
        err.fieldErrors.every((e) => /^[A-Z_]+$/.test(e.code)),
        JSON.stringify(err)
      );
      return true;
    });
  });
});
