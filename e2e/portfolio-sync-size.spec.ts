import { test, expect, type Page } from "@playwright/test";
import { newOwner, signUpAndEnter } from "./helpers.js";

const API = "http://localhost:3000";
const MB = 1024 * 1024;

/** The session's tRPC headers, read from the console's own storage. */
async function authHeaders(page: Page): Promise<Record<string, string>> {
  const auth = await page.evaluate(() => ({
    token: localStorage.getItem("accessToken"),
    workspace: localStorage.getItem("workspace")
  }));
  return { Authorization: `Bearer ${auth.token}`, "x-workspace": auth.workspace ?? "" };
}

/** Posts one tRPC mutation the way the console's batch link does, and returns the response. */
async function postMutation(page: Page, path: string, input: unknown) {
  return page.request.post(`/trpc/${path}?batch=1`, {
    headers: await authHeaders(page),
    data: { 0: input },
    timeout: 90_000
  });
}

/** Creates a portfolio from the Carteras page and returns its id. */
async function createPortfolio(page: Page, name: string, clientId: string): Promise<string> {
  await page.getByRole("link", { name: "Carteras" }).click();
  await page
    .getByRole("button", { name: /Nueva cartera/ })
    .first()
    .click();
  await page.getByLabel("Nombre de la cartera").fill(name);
  await page.getByLabel("ID del cliente").fill(clientId);
  await page.getByRole("button", { name: "Crear cartera" }).click();
  await page.getByText(name).click();
  await expect(page).toHaveURL(/\/portfolios\/[a-f0-9-]+$/);
  return page.url().split("/portfolios/")[1];
}

/** An account row with every terms field, the shape an integrator syncs. */
function row(i: number) {
  const n = String(i).padStart(6, "0");
  return {
    externalId: `WO-${n}`,
    fullName: `Cliente ${n}`,
    phone: `+1809555${String(i % 10000).padStart(4, "0")}`,
    principalAmount: 25000,
    termsAmount: 2500,
    termsFrequency: "MONTHLY",
    termsLength: 12,
    outstandingBalance: 7500,
    daysPastDue: 45,
    missedInstallments: 3
  };
}

/**
 * The tRPC request size limit (issue #267). A REPLACE snapshot of a few thousand accounts is
 * far over Express's 100 KB default; /trpc accepts up to 10 MB while the /api webhook routes
 * keep the 100 KB default. Assumes the dev stack is running (see playwright.config.ts).
 */
test.describe("portfolio sync request size", () => {
  test.setTimeout(120_000);

  test("accepts large tRPC syncs up to 10 MB and keeps /api at 100 KB", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("sync-size"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);

    // --- A 3,000-row REPLACE (about 700 KB) is synced -----------------------------------------
    const rows = Array.from({ length: 3000 }, (_, i) => row(i + 1));
    const started = Date.now();
    const sync = await postMutation(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "REPLACE",
      rows
    });
    console.log(`3,000-row REPLACE: HTTP ${sync.status()} in ${Date.now() - started} ms`);
    expect(sync.status(), await sync.text()).toBe(200);

    const list = await page.request.get(
      `/trpc/portfolios.listAccounts?batch=1&input=${encodeURIComponent(
        JSON.stringify({ 0: { portfolioId, limit: 1, offset: 0 } })
      )}`,
      { headers: await authHeaders(page) }
    );
    const data = (await list.json())[0].result.data;
    expect((data.json ?? data).total).toBe(3000);

    // --- About 9 MB reaches the procedure (rejected by validation, not by size) ---------------
    const invalid = { externalId: "WO-X", fullName: "", outstandingBalance: 0 };
    const nineMb = await postMutation(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [{ ...invalid, negotiationOptions: "x".repeat(9 * MB) }]
    });
    expect(nineMb.status()).not.toBe(413);
    expect(nineMb.status()).toBe(400);

    // --- Over 10 MB is still refused ----------------------------------------------------------
    const elevenMb = await postMutation(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [{ ...invalid, negotiationOptions: "x".repeat(11 * MB) }]
    });
    expect(elevenMb.status()).toBe(413);

    // --- The /api webhook routes keep the 100 KB default ---------------------------------------
    const contactLog = await page.request.post(`${API}/api/contact-logs`, {
      data: { pad: "x".repeat(150 * 1024) }
    });
    expect(contactLog.status()).toBe(413);
  });
});
