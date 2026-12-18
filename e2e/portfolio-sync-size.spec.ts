import { test, expect } from "@playwright/test";
import { authHeaders, createPortfolio, newOwner, postMutation, signUpAndEnter } from "./helpers.js";

const API = "http://localhost:3000";
const MB = 1024 * 1024;

/** An account entry with every loan field, the shape an integrator syncs. */
function entry(i: number) {
  const n = String(i).padStart(6, "0");
  return {
    externalId: `WO-${n}`,
    status: "IN_PORTFOLIO",
    fullName: `Cliente ${n}`,
    phone: `+1809555${String(i % 10000).padStart(4, "0")}`,
    originalPrincipal: 25000,
    installmentAmount: 2500,
    installmentFrequency: "MONTHLY",
    totalInstallments: 12,
    outstandingBalance: 7500,
    outstandingPrincipal: 6000,
    daysPastDue: 45,
    missedInstallments: 3
  };
}

/**
 * The tRPC request size limit (issue #267). A whole portfolio of a few thousand accounts is
 * far over Express's 100 KB default; /trpc accepts up to 10 MB while the /api webhook routes
 * keep the 100 KB default. Assumes the dev stack is running (see playwright.config.ts).
 */
test.describe("portfolio sync request size", () => {
  test.setTimeout(120_000);

  test("accepts large tRPC syncs up to 10 MB and keeps /api at 100 KB", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("sync-size"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);

    // --- A 3,000-account sync (about 900 KB) is saved ----------------------------------------
    const accounts = Array.from({ length: 3000 }, (_, i) => entry(i + 1));
    const started = Date.now();
    const sync = await postMutation(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "REMOVE",
      accounts
    });
    console.log(`3,000-account sync: HTTP ${sync.status()} in ${Date.now() - started} ms`);
    expect(sync.status(), await sync.text()).toBe(200);

    const list = await page.request.get(
      `/trpc/portfolios.listAccounts?batch=1&input=${encodeURIComponent(
        JSON.stringify({ 0: { portfolioId, limit: 1, offset: 0 } })
      )}`,
      { headers: await authHeaders(page) }
    );
    const data = (await list.json())[0].result.data;
    expect((data.json ?? data).total).toBe(3000);

    // --- About 9 MB reaches the procedure (rejected by its shape, not by size) ----------------
    // An empty externalId fails the whole call, so nothing is saved.
    const invalid = {
      externalId: "",
      status: "IN_PORTFOLIO",
      fullName: "X",
      outstandingBalance: 0
    };
    const nineMb = await postMutation(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [{ ...invalid, negotiationOptions: "x".repeat(9 * MB) }]
    });
    expect(nineMb.status()).not.toBe(413);
    expect(nineMb.status()).toBe(400);

    // --- Over 10 MB is still refused ----------------------------------------------------------
    const elevenMb = await postMutation(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [{ ...invalid, negotiationOptions: "x".repeat(11 * MB) }]
    });
    expect(elevenMb.status()).toBe(413);

    // --- The /api webhook routes keep the 100 KB default ---------------------------------------
    const contactLog = await page.request.post(`${API}/api/contact-logs`, {
      data: { pad: "x".repeat(150 * 1024) }
    });
    expect(contactLog.status()).toBe(413);
  });
});
