import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildRecoveryContext } from "./recoveryContext.js";

const NOW = new Date("2026-10-28T15:00:00Z");

describe("buildRecoveryContext", () => {
  it("builds the empty context an exit stores, with every field an older reader expects", () => {
    assert.deepEqual(buildRecoveryContext([], "acc-1", NOW, NOW), {
      hasGestion: false,
      touches: 0,
      activeCampaigns: [],
      lastTouch: null,
      daysSinceLastTouch: null
    });
  });

  it("keeps only the account's gestiones in the range", () => {
    const log = (id: string, accountId: string, contactedAt: string) => ({
      id,
      portfolioAccountId: accountId,
      campaignId: "c1",
      campaign: { name: "Mora" },
      agentType: "SMS",
      delivery: "DELIVERED",
      path: null,
      outcome: null,
      contactedAt: new Date(contactedAt)
    });
    const context = buildRecoveryContext(
      [
        log("in", "acc-1", "2026-10-27T15:00:00Z"),
        log("other", "acc-2", "2026-10-27T15:00:00Z"),
        log("before", "acc-1", "2026-10-20T15:00:00Z")
      ],
      "acc-1",
      new Date("2026-10-21T15:00:00Z"),
      NOW
    );
    assert.equal(context.touches, 1);
    assert.equal(context.lastTouch?.contactLogId, "in");
    assert.equal(context.daysSinceLastTouch, 1);
  });
});
