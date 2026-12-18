import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { updateAccountInputSchema } from "./portfolios.js";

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
