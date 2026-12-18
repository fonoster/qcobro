import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { integrationSkip } from "./integrationSkip.js";

describe("integrationSkip", () => {
  it("runs the suite when DATABASE_URL is set", () => {
    assert.equal(integrationSkip({ DATABASE_URL: "postgresql://x" }), false);
  });

  it("skips without DATABASE_URL", () => {
    assert.equal(integrationSkip({}), "no DATABASE_URL");
  });

  it("fails without DATABASE_URL when QCOBRO_REQUIRE_DB=1", () => {
    assert.throws(
      () => integrationSkip({ QCOBRO_REQUIRE_DB: "1" }),
      /^Error: DATABASE_URL is required when QCOBRO_REQUIRE_DB=1$/
    );
  });
});
