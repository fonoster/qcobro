import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyContactCorrections } from "./contactCorrections.js";

const FILE_PHONE = "+18095550199";

describe("applyContactCorrections", () => {
  const incoming = (over: Partial<{ phone: string | null; email: string | null }> = {}) => ({
    fullName: "Ana García",
    phone: null,
    email: null,
    ...over
  });

  for (const [sent, phone] of [
    ["the value it had before", FILE_PHONE],
    ["no value", null]
  ] as const) {
    it(`keeps the correction when the file sends ${sent}`, () => {
      const out = applyContactCorrections(
        { phone: FILE_PHONE },
        incoming({ phone, email: "new@email.com" })
      );
      assert.equal("phone" in out, false);
      assert.deepEqual(out.contactCorrections, { phone: FILE_PHONE });
      // A field that wasn't corrected follows the file as always.
      assert.equal(out.email, "new@email.com");
    });
  }

  it("lets any other value win and ends the correction", () => {
    const out = applyContactCorrections({ phone: FILE_PHONE }, incoming({ phone: "+18095550777" }));
    assert.equal(out.phone, "+18095550777");
    assert.deepEqual(out.contactCorrections, {});
  });

  it("compares a recorded phone that isn't stored in E.164", () => {
    const out = applyContactCorrections(
      { phone: "1 809 555 0199" },
      incoming({ phone: FILE_PHONE })
    );
    assert.equal("phone" in out, false);
  });

  it("keeps a correction of a field the file had empty until the file brings a value", () => {
    assert.equal("email" in applyContactCorrections({ email: null }, incoming()), false);
    const out = applyContactCorrections({ email: null }, incoming({ email: "file@email.com" }));
    assert.equal(out.email, "file@email.com");
    assert.deepEqual(out.contactCorrections, {});
  });
});
