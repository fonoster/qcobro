import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { csvColumn, parseCsv } from "./csv.js";

const HEADER =
  "loan_id,status,full_name,outstanding_balance,outstanding_principal,phone_number," +
  "installment_amount,missed_installments,days_past_due,last_payment_date";

describe("parseCsv", () => {
  it("reads an IN_PORTFOLIO row and a leaving row that carries only loan_id and status", () => {
    const { accounts, errors } = parseCsv(
      `${HEADER}\n` +
        "PR-000123,,María Pérez,8500,21000,+18095550123,2500,2,12,2026-11-02\n" +
        "PR-000124,CAUGHT_UP,,,,,,,,\n"
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(accounts, [
      {
        externalId: "PR-000123",
        status: "IN_PORTFOLIO",
        fullName: "María Pérez",
        outstandingBalance: 8500,
        outstandingPrincipal: 21000,
        phone: "+18095550123",
        installmentAmount: 2500,
        missedInstallments: 2,
        daysPastDue: 12,
        lastPaymentDate: "2026-11-02"
      },
      { externalId: "PR-000124", status: "CAUGHT_UP" }
    ]);
  });

  it("accepts every leaving status", () => {
    const { accounts, errors } = parseCsv(
      "loan_id,status\nA,CAUGHT_UP\nB,PAID_OFF\nC,WRITTEN_OFF\nD,OTHER\nE,IN_PORTFOLIO\n"
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(
      accounts.map((a) => a.status),
      ["CAUGHT_UP", "PAID_OFF", "WRITTEN_OFF", "OTHER", "IN_PORTFOLIO"]
    );
  });

  it("reports an unknown status as a file error", () => {
    const { errors } = parseCsv("loan_id,status\nA,PAGADO\n");
    assert.deepEqual(errors, [
      { code: "INVALID_STATUS", row: 2, column: "status", value: "PAGADO" }
    ]);
  });

  it("reports an unknown header by its name", () => {
    const { errors, accounts } = parseCsv(
      "loan_id,full_name,outstanding_balance,phone\nA,Ana,100,+18095550123\n"
    );
    assert.deepEqual(errors, [{ code: "UNKNOWN_COLUMN", column: "phone" }]);
    assert.deepEqual(accounts, []);
  });

  it("requires a loan_id header and nothing else", () => {
    assert.deepEqual(parseCsv("full_name,outstanding_balance\nAna,100\n").errors, [
      { code: "MISSING_LOAN_ID", column: "loan_id" }
    ]);
    assert.deepEqual(parseCsv("loan_id\nA\n").errors, []);
  });

  it("reports a file with no data rows", () => {
    assert.deepEqual(parseCsv("loan_id,full_name\n").errors, [{ code: "EMPTY_FILE" }]);
  });

  it("reports an empty loan_id with its row", () => {
    assert.deepEqual(parseCsv("loan_id,full_name\nA,Ana\n,Luis\n").errors, [
      { code: "EMPTY_LOAN_ID", row: 3, column: "loan_id" }
    ]);
  });

  it("reads the old header names and the new ones into the same fields", () => {
    const old = parseCsv(
      "loan_id,full_name,outstanding_balance,principal_amount,terms_amount,terms_frequency,terms_length\n" +
        "A,Ana,100,15000,4200,weekly,24\n"
    );
    const current = parseCsv(
      "loan_id,full_name,outstanding_balance,original_principal,installment_amount,installment_frequency,total_installments\n" +
        "A,Ana,100,15000,4200,weekly,24\n"
    );
    assert.deepEqual(old.errors, []);
    assert.deepEqual(old.accounts, current.accounts);
    assert.deepEqual(current.accounts[0], {
      externalId: "A",
      status: "IN_PORTFOLIO",
      fullName: "Ana",
      outstandingBalance: 100,
      outstandingPrincipal: null,
      originalPrincipal: 15000,
      installmentAmount: 4200,
      installmentFrequency: "weekly",
      totalInstallments: 24
    });
    assert.equal(old.columns.installmentAmount, "terms_amount");
    assert.equal(current.columns.installmentAmount, "installment_amount");
  });

  it("reports both names of one field in one file", () => {
    const { errors } = parseCsv("loan_id,terms_amount,installment_amount\nA,1,1\n");
    assert.deepEqual(errors, [{ code: "DUPLICATE_COLUMN", column: "installment_amount" }]);
  });

  it("reads 15.0 in a count as 15 and reports 15.5", () => {
    assert.equal(parseCsv("loan_id,days_past_due\nA,15.0\n").accounts[0]?.daysPastDue, 15);
    assert.deepEqual(parseCsv("loan_id,days_past_due\nA,15.5\n").errors, [
      { code: "NOT_INTEGER", row: 2, column: "days_past_due", value: "15.5" }
    ]);
  });

  it("reads money with or without thousands separators", () => {
    const { accounts, errors } = parseCsv(
      'loan_id,full_name,outstanding_balance\nA,Ana,1500.50\nB,Luis,"1,500.50"\n'
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(
      accounts.map((a) => (a as { outstandingBalance: number }).outstandingBalance),
      [1500.5, 1500.5]
    );
  });

  it("passes a negative balance through for the server to reject", () => {
    const { accounts, errors } = parseCsv("loan_id,full_name,outstanding_balance\nA,Ana,-100\n");
    assert.deepEqual(errors, []);
    assert.equal((accounts[0] as { outstandingBalance: number }).outstandingBalance, -100);
  });

  it("reports a number a column can't hold", () => {
    assert.deepEqual(parseCsv("loan_id,outstanding_principal\nA,N/A\n").errors, [
      { code: "NOT_A_NUMBER", row: 2, column: "outstanding_principal", value: "N/A" }
    ]);
  });

  it("reads dates as YYYY-MM-DD only", () => {
    assert.deepEqual(parseCsv("loan_id,last_payment_date\nA,31/12/2026\n").errors, [
      { code: "NOT_A_DATE", row: 2, column: "last_payment_date", value: "31/12/2026" }
    ]);
    assert.deepEqual(parseCsv("loan_id,last_payment_date\nA,2026-02-30\n").errors, [
      { code: "NOT_A_DATE", row: 2, column: "last_payment_date", value: "2026-02-30" }
    ]);
  });

  it("sends an empty cell as an empty value, never 0", () => {
    const { accounts } = parseCsv(
      "loan_id,full_name,outstanding_balance,outstanding_principal,days_past_due,email\nA,Ana,100,,,\n"
    );
    assert.deepEqual(accounts[0], {
      externalId: "A",
      status: "IN_PORTFOLIO",
      fullName: "Ana",
      outstandingBalance: 100,
      outstandingPrincipal: null,
      daysPastDue: null,
      email: null
    });
  });

  it("leaves out an empty required value so the server rejects that row", () => {
    const { accounts, errors } = parseCsv("loan_id,full_name,outstanding_balance\nA,,\n");
    assert.deepEqual(errors, []);
    assert.deepEqual(accounts[0], {
      externalId: "A",
      status: "IN_PORTFOLIO",
      outstandingPrincipal: null
    });
  });

  it("counts the header as row 1, blank lines included", () => {
    const { errors } = parseCsv("loan_id,days_past_due\nA,1\n\nB,x\n");
    assert.deepEqual(errors, [
      { code: "NOT_A_NUMBER", row: 4, column: "days_past_due", value: "x" }
    ]);
  });

  it("gives the file row of each entry", () => {
    assert.deepEqual(parseCsv("loan_id\nA\n\nB\n").rows, [2, 4]);
  });

  it("names a field by the header the file used, else by its current name", () => {
    const { columns } = parseCsv("loan_id,terms_amount\nA,1\n");
    assert.equal(csvColumn("installmentAmount", columns), "terms_amount");
    assert.equal(csvColumn("fullName", columns), "full_name");
  });

  it("maps each field to the header the file used", () => {
    const { columns } = parseCsv("LOAN_ID,Full_Name,phone_number\nA,Ana,+1\n");
    assert.equal(columns.externalId, "loan_id");
    assert.equal(columns.fullName, "full_name");
    assert.equal(columns.phone, "phone_number");
  });
});
