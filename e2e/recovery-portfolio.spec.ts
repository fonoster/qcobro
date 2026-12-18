import { test, expect, type Page } from "@playwright/test";
import { importCsv, newOwner, signUpAndEnter } from "./helpers.js";

/** Calls a tRPC query with the console's own session, and returns its data. */
async function query(page: Page, procedure: string, input: unknown) {
  const auth = await page.evaluate(() => ({
    token: localStorage.getItem("accessToken"),
    workspace: localStorage.getItem("workspace")
  }));
  const encoded = encodeURIComponent(JSON.stringify({ 0: input }));
  const res = await page.request.get(`/trpc/${procedure}?batch=1&input=${encoded}`, {
    headers: { Authorization: `Bearer ${auth.token}`, "x-workspace": auth.workspace ?? "" }
  });
  expect(res.ok(), `${procedure}: ${await res.text()}`).toBeTruthy();
  const data = (await res.json())[0].result.data;
  return data.json ?? data;
}

/** Creates a portfolio and opens its import dialog. */
async function openImport(page: Page): Promise<string> {
  const stamp = Date.now();
  await signUpAndEnter(page, newOwner("principal"), `WS ${stamp}`);
  await page.getByRole("link", { name: "Carteras" }).click();
  await page
    .getByRole("button", { name: /Nueva cartera/ })
    .first()
    .click();
  await page.getByLabel("Nombre de la cartera").fill(`Cartera ${stamp}`);
  await page.getByLabel("ID del cliente").fill(`cli-${stamp}`);
  await page.getByRole("button", { name: "Crear cartera" }).click();
  await page.getByText(`Cartera ${stamp}`).click();
  await expect(page).toHaveURL(/\/portfolios\/[a-f0-9-]+$/);

  await page.getByRole("button", { name: "Sincronizar CSV" }).click();
  return page.url().split("/portfolios/")[1];
}

/** A CSV with one `outstanding_principal` cell per account. */
function principalsFile(cells: string[]) {
  return {
    name: "principal.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "loan_id,full_name,outstanding_balance,principal_amount,outstanding_principal,missed_installments\n" +
        cells.map((cell, i) => `FT-PRI-${i + 1},Ana E2E,10000,15000,${cell},1\n`).join("")
    )
  };
}

/** Creates a portfolio and imports a CSV with one `outstanding_principal` cell per account. */
async function importPrincipals(page: Page, cells: string[]): Promise<string> {
  const portfolioId = await openImport(page);
  await importCsv(page, principalsFile(cells));
  return portfolioId;
}

test.describe("outstanding principal", () => {
  // Wide enough to include today in any timezone; days before the first sync don't count.
  const DAY_MS = 24 * 60 * 60 * 1000;
  const day = (offset: number) => new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);
  const period = { from: day(-2), to: day(2) };

  test("CSV outstanding_principal feeds the average", async ({ page }) => {
    const portfolioId = await importPrincipals(page, ["8000", "4500.50"]);
    const summary = await query(page, "recovery.summary", { ...period, portfolioId });
    expect(summary.averageAssignedPrincipal).toBe(12500.5);
    expect(summary.accountsWithoutPrincipal).toBe(0);
  });

  test("an outstanding_principal cell that isn't a number is a file error", async ({ page }) => {
    await openImport(page);
    await page.locator('input[type="file"]').setInputFiles(principalsFile(["N/A", "8000"]));
    await expect(
      page.getByText("Fila 2, outstanding_principal: N/A no es un número")
    ).toBeVisible();
    await page.getByRole("radio", { name: /^Siguen en la cartera/ }).check();
    await expect(page.getByRole("button", { name: "Revisar", exact: true })).toBeDisabled();
  });

  test("an outstanding_principal of 0 or with a thousands separator is stored", async ({
    page
  }) => {
    const portfolioId = await importPrincipals(page, ["0", '"8,000"']);
    const { items } = await query(page, "portfolios.listAccounts", {
      portfolioId,
      limit: 50,
      offset: 0
    });
    const stored = Object.fromEntries(
      items.map((a: { externalId: string; outstandingPrincipal: number | null }) => [
        a.externalId,
        a.outstandingPrincipal
      ])
    );
    expect(stored).toEqual({ "FT-PRI-1": 0, "FT-PRI-2": 8000 });
  });

  test("an empty outstanding_principal cell stores null", async ({ page }) => {
    const portfolioId = await importPrincipals(page, ["8000", ""]);
    const { items } = await query(page, "portfolios.listAccounts", {
      portfolioId,
      limit: 50,
      offset: 0
    });
    const stored = Object.fromEntries(
      items.map((a: { externalId: string; outstandingPrincipal: number | null }) => [
        a.externalId,
        a.outstandingPrincipal
      ])
    );
    expect(stored).toEqual({ "FT-PRI-1": 8000, "FT-PRI-2": null });
    const summary = await query(page, "recovery.summary", { ...period, portfolioId });
    expect(summary.averageAssignedPrincipal).toBeNull();
    expect(summary.accountsWithoutPrincipal).toBe(1);
  });
});
