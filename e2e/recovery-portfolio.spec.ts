import { test, expect, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { newOwner, signUpAndEnter } from "./helpers.js";

// The shared fixture has no missed_installments column, so it drives the missing-column warning.
const CSV_WITHOUT_MISSED = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "accounts.csv"
);
const API = "http://localhost:3000";

/** One overdue account at RD$ 2,500 per installment with `missed` installments overdue. */
function accountsFile(missed: number) {
  return {
    name: `cartera-${missed}.csv`,
    mimeType: "text/csv",
    buffer: Buffer.from(
      "loan_id,full_name,phone_number,outstanding_balance,days_past_due,terms_amount,missed_installments\n" +
        `FT-REC-1,Ana E2E,+17853178070,10000,40,2500,${missed}\n`
    )
  };
}

/**
 * Portfolio recovery golden path (#210): the import modal defaults to "Agregar y actualizar"
 * and warns when a mode or a file can't detect payments; a second import with fewer missed
 * installments shows "Pagos detectados" with the partial recovery. (The per-cartera
 * Recuperación section is no longer rendered: #250.) Assumes the dev stack is running.
 */
test.describe("portfolio recovery", () => {
  test("an import that lowers missed_installments shows up as a partial recovery", async ({
    page
  }) => {
    const owner = newOwner("recovery");
    const stamp = Date.now();
    const portfolioName = `Cartera ${stamp}`;

    await signUpAndEnter(page, owner, `WS ${stamp}`);

    await page.getByRole("link", { name: "Carteras" }).click();
    await page
      .getByRole("button", { name: /Nueva cartera/ })
      .first()
      .click();
    await page.getByLabel("Nombre de la cartera").fill(portfolioName);
    await page.getByLabel("ID del cliente").fill(`cli-${stamp}`);
    await page.getByRole("button", { name: "Crear cartera" }).click();
    await page.getByText(portfolioName).click();
    await expect(page).toHaveURL(/\/portfolios\/[a-f0-9-]+$/);
    const portfolioId = page.url().split("/portfolios/")[1];

    // --- Import modal: default mode, the APPEND_ONLY warning, the missing column ---------
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    // The import modal has no dialog role, so its controls are found on the page.
    const dialog = page;
    const appendOnlyWarning = dialog.getByText(
      "Este modo no actualiza cuentas existentes: no se detectarán pagos."
    );
    await expect(dialog.getByRole("radio", { name: /Agregar y actualizar/ })).toBeChecked();
    await expect(appendOnlyWarning).toHaveCount(0);
    await dialog.getByRole("radio", { name: /Solo agregar nuevas/ }).check();
    await expect(appendOnlyWarning).toBeVisible();
    await dialog.getByRole("radio", { name: /Agregar y actualizar/ }).check();
    await expect(appendOnlyWarning).toHaveCount(0);

    const missingColumn = dialog.getByText("Falta la columna missed_installments");
    await page.locator('input[type="file"]').setInputFiles(CSV_WITHOUT_MISSED);
    await expect(missingColumn).toBeVisible();

    // --- First sync: 3 installments overdue. Nothing to detect yet. --------------------
    await page.locator('input[type="file"]').setInputFiles(accountsFile(3));
    await expect(missingColumn).toHaveCount(0);
    await dialog.getByRole("button", { name: "Importar 1 cuentas" }).click();
    await expect(dialog.getByText("Importación completada")).toBeVisible();
    await expect(dialog.getByText("Pagos detectados", { exact: true })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();

    // --- A gestión between the two syncs ------------------------------------------------
    const auth = await page.evaluate(() => ({
      token: localStorage.getItem("accessToken"),
      workspace: localStorage.getItem("workspace")
    }));
    const headers = { Authorization: `Bearer ${auth.token}`, "x-workspace": auth.workspace ?? "" };
    const input = encodeURIComponent(JSON.stringify({ 0: { portfolioId, limit: 50, offset: 0 } }));
    const listRes = await page.request.get(`/trpc/portfolios.listAccounts?batch=1&input=${input}`, {
      headers
    });
    const listData = (await listRes.json())[0].result.data;
    const accountId = (listData.json ?? listData).items[0].id as string;
    const res = await page.request.post(`${API}/api/contact-logs`, {
      data: {
        portfolioAccountId: accountId,
        agentType: "VOICE_AI",
        contactedAt: new Date().toISOString(),
        delivery: "DELIVERED",
        path: "ENGAGED",
        outcome: "CALLBACK_REQUESTED",
        channelData: { to: "+17853178070", providerRef: `call-${stamp}` }
      }
    });
    expect(res.ok()).toBeTruthy();

    // --- Second sync: 1 installment overdue, so 2 × 2,500 were paid -------------------
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    await page.locator('input[type="file"]').setInputFiles(accountsFile(1));
    await dialog.getByRole("button", { name: "Importar 1 cuentas" }).click();
    await expect(dialog.getByText("Pagos detectados", { exact: true })).toBeVisible();
    await expect(dialog.getByText(/5,000.* · 1 cuenta$/)).toBeVisible();
    await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();

    // --- The console never mentions exits ----------------------------------------------
    await expect(page.getByText(/salida/i)).toHaveCount(0);
  });
});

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

/** Creates a portfolio, imports a CSV with one `outstanding_principal` cell per account. */
async function importPrincipals(page: Page, cells: string[]): Promise<string> {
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
  await page.locator('input[type="file"]').setInputFiles({
    name: "principal.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "loan_id,full_name,outstanding_balance,principal_amount,outstanding_principal,missed_installments\n" +
        cells.map((cell, i) => `FT-PRI-${i + 1},Ana E2E,10000,15000,${cell},1\n`).join("")
    )
  });
  await page.getByRole("button", { name: `Importar ${cells.length} cuentas` }).click();
  await expect(page.getByText("Importación completada")).toBeVisible();
  return page.url().split("/portfolios/")[1];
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

  test("an outstanding_principal cell that isn't a number stores null", async ({ page }) => {
    const cells = ["N/A", "-", "pendiente", "0", '"8,000"'];
    const portfolioId = await importPrincipals(page, cells);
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
    expect(stored).toEqual({
      "FT-PRI-1": null,
      "FT-PRI-2": null,
      "FT-PRI-3": null,
      "FT-PRI-4": 0,
      "FT-PRI-5": 8000
    });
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
