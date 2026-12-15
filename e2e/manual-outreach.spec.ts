import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { newOwner, postMutation, signUpAndEnter, startNewAgent } from "./helpers.js";

const CSV = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "accounts.csv");

/**
 * Manual outreach golden path: create an SMS agent, import an account, then open the
 * customer row's ⋯ "Contactar manualmente" modal and verify it requires an agent (no
 * campaign) and shows the channel + a rendered preview. The preview also guards number
 * formatting: amounts arrive grouped and `{{digits}}` spells a phone out, which is what
 * text-to-speech needs on the pre-recorded voice channel. Stops short of sending (live
 * dispatch is covered by unit tests + manual smoke tests), then checks that an account removed
 * meanwhile can't be contacted. Assumes the dev stack is running (see playwright.config.ts).
 */
test.describe("manual outreach", () => {
  test("⋯ Contactar manualmente — agent required, channel + preview shown", async ({ page }) => {
    const owner = newOwner("manual-outreach");
    const stamp = Date.now();
    const portfolioName = `Cartera ${stamp}`;
    const agentName = `Recordatorio ${stamp}`;
    const body = "Hola {{firstName}}, su saldo es {{outstandingBalance}}. Tel {{digits phone}}.";

    await signUpAndEnter(page, owner, `WS ${stamp}`);

    // --- Portfolio -----------------------------------------------------------
    await page.getByRole("link", { name: "Carteras" }).click();
    await page
      .getByRole("button", { name: /Nueva cartera/ })
      .first()
      .click();
    await page.getByLabel("Nombre de la cartera").fill(portfolioName);
    await page.getByLabel("ID del cliente").fill(`cli-${stamp}`);
    await page.getByRole("button", { name: "Crear cartera" }).click();
    await expect(page.getByText(portfolioName)).toBeVisible();

    // --- SMS agent (fast; no Fonoster sync) ----------------------------------
    await page.getByRole("link", { name: "Agentes IA" }).click();
    await startNewAgent(page, "SMS");
    await page.getByLabel("Nombre del agente").fill(agentName);
    await page.getByLabel("Cuerpo del mensaje").fill(body);
    await page.getByLabel(/ID de remitente/).fill("DEMO");
    await page.getByRole("button", { name: "Crear agente" }).click();
    await expect(page.getByText(agentName)).toBeVisible();

    // --- Import one account into the portfolio -------------------------------
    await page.getByRole("link", { name: "Carteras" }).click();
    await page.getByText(portfolioName).click();
    await expect(page).toHaveURL(/\/portfolios\/[a-f0-9-]+$/);
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    await page.locator('input[type="file"]').setInputFiles(CSV);
    await page.getByRole("button", { name: "Importar 1 cuentas" }).click();
    await page.getByRole("button", { name: "Cerrar", exact: true }).click();
    await expect(page.getByText("María E2E")).toBeVisible();

    // --- ⋯ → Contactar manualmente (agent-based, no campaign) ----------------
    const accountRow = page.locator("tr", { hasText: "María E2E" });
    await accountRow.getByRole("button").last().click();
    await page.getByRole("button", { name: "Contactar manualmente" }).click();

    // An agent is required (no campaign); selecting it shows the channel + preview.
    await page.getByLabel("Agente").selectOption({ label: agentName });
    await expect(page.getByText(/^SMS · mensaje a /)).toBeVisible();
    // The preview renders client-side while the dispatch renders server-side, so this line
    // is what catches the two drifting apart: the amount must arrive grouped (4,800 — not
    // 4800, which text-to-speech reads wrong) and {{digits}} must spell the phone out.
    await expect(
      page.getByText("Hola María, su saldo es 4,800. Tel 1 7 8 5 3 1 7 8 0 7 0.")
    ).toBeVisible();
    const send = page.getByRole("button", { name: "Contactar", exact: true });
    await expect(send).toBeVisible();

    // --- The account leaves the portfolio meanwhile (another operator, a sync): no contact ----
    await page.getByRole("button", { name: "Cancelar" }).click();
    const removal = await postMutation(page, "portfolios.syncAccounts", {
      portfolioId: page.url().split("/portfolios/")[1],
      mode: "UPDATE_EXISTING",
      rows: [],
      exits: [{ externalId: "FT-E2E-1", reason: "OTHER" }]
    });
    expect(removal.status(), await removal.text()).toBe(200);

    await accountRow.getByRole("button").last().click();
    await page.getByRole("button", { name: "Contactar manualmente" }).click();
    await page.getByLabel("Agente").selectOption({ label: agentName });
    await expect(page.getByText(/^SMS · mensaje a /)).toBeVisible();
    await send.click();
    await expect(page.getByText("Esta cuenta ya no está en la cartera.")).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();

    await accountRow.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Contactar seleccionados" }).click();
    await page.getByLabel("Agente").selectOption({ label: agentName });
    await page.getByRole("button", { name: "Contactar 1", exact: true }).click();
    await expect(page.getByText("Esta cuenta ya no está en la cartera.")).toBeVisible();
  });
});
