import { test, expect } from "@playwright/test";
import { newOwner, signUpAndEnter, startNewAgent } from "./helpers.js";

/**
 * Campaigns-core happy path: create an agent template, create a campaign (which
 * starts ACTIVE) referencing it over a portfolio, choosing specific days of the
 * week, pause the campaign, and inspect its detail page. Assumes the dev stack
 * is running (see playwright.config.ts).
 */
test.describe("campaigns core", () => {
  test("agent template → campaign → activate → detail", async ({ page }) => {
    const owner = newOwner("campaigns");
    const stamp = Date.now();
    const portfolioName = `Cartera ${stamp}`;
    const agentName = `Agente Voz ${stamp}`;
    const campaignName = `Campaña ${stamp}`;

    await signUpAndEnter(page, owner, `WS ${stamp}`);

    // --- A portfolio to target -------------------------------------------------
    await page.getByRole("link", { name: "Carteras" }).click();
    await expect(page).toHaveURL(/\/portfolios$/);
    await page
      .getByRole("button", { name: /Nueva cartera/ })
      .first()
      .click();
    await page.getByLabel("Nombre de la cartera").fill(portfolioName);
    await page.getByLabel("ID del cliente").fill(`cli-${stamp}`);
    await page.getByRole("button", { name: "Crear cartera" }).click();
    await expect(page.getByText(portfolioName)).toBeVisible();

    // --- 11.1 Create a VOICE_AI agent template --------------------------------
    await page.getByRole("link", { name: "Agentes IA" }).click();
    await expect(page).toHaveURL(/\/agent-templates$/);
    // Template-variables hint is surfaced on the list header.
    await expect(page.getByText("{{firstName}}")).toBeVisible();
    await startNewAgent(page, "Voz IA");
    await page.getByLabel("Nombre del agente").fill(agentName);
    // VOICE_AI is the default type. Idioma + Voz are now config-sourced selects.
    await page.getByLabel("Idioma", { exact: true }).selectOption("es-419");
    await page.getByLabel("Voz", { exact: true }).selectOption({ label: "Sofía (es, femenina)" });
    await page.getByLabel("Primer mensaje").fill("Hola, le llamo de QCobro.");
    await page.getByLabel("Prompt del sistema").fill("Sé cordial y claro.");
    // Idle options are pre-filled from the deployment default (15000 ms / 3); the operator
    // can override but does not have to.
    await expect(page.getByLabel("Tiempo de inactividad (ms, mín. 3000)")).toHaveValue("15000");
    await expect(page.getByLabel("Máximo de reintentos")).toHaveValue("3");
    await expect(page.getByLabel("Mensaje de inactividad")).not.toHaveValue("");
    // Barge-in defaults off.
    await expect(page.getByLabel(/Permitir que el cliente interrumpa/)).not.toBeChecked();
    // Hang-up on machines defaults on, like pre-recorded.
    await expect(page.getByLabel("Colgar si contesta un buzón de voz")).toBeChecked();
    await page.getByRole("button", { name: "Crear agente" }).click();
    // VOICE_AI create runs a best-effort Fonoster sync inline (≤15s timeout), so
    // give the row a wide window to appear.
    await expect(page.getByText(agentName)).toBeVisible({ timeout: 25000 });

    // --- 11.2 Create a campaign (starts ACTIVE), running Mon + Fri only -------
    await page.getByRole("link", { name: "Campañas" }).click();
    await expect(page).toHaveURL(/\/campaigns$/);
    await page.getByRole("button", { name: /Nueva campaña/ }).click();
    await page.getByLabel("Nombre de la campaña").fill(campaignName);
    // Carteras is a multi-select: open it, then tick the portfolio.
    await page.getByLabel("Carteras", { exact: true }).click();
    await page.locator("label", { hasText: portfolioName }).getByRole("checkbox").check();
    // Agent options read "<channel> · <name>".
    await page
      .getByLabel("Agente", { exact: true })
      .selectOption({ label: `Voz IA · ${agentName}` });
    await page.getByLabel("Fecha de inicio").fill("2026-07-01");
    // Days default to weekdays (Lun–Vie); deselect Mar/Mié/Jue → leaves Lun + Vie.
    for (const day of ["Mar", "Mié", "Jue"]) {
      await page.getByRole("button", { name: day, exact: true }).click();
    }
    // An inverted window (end before start) is rejected inline, not silently saved.
    // Only the end time moves — the start keeps its 09:00 default, which 11.5 asserts on.
    await page.getByLabel("Hora de fin").fill("05:00");
    await page.getByRole("button", { name: "Crear campaña" }).click();
    await expect(
      page.getByText("La hora de fin debe ser posterior a la hora de inicio.")
    ).toBeVisible();
    await page.getByLabel("Hora de fin").fill("18:00");
    await page.getByRole("button", { name: "Crear campaña" }).click();

    const campaignRow = page.locator("tr", { hasText: campaignName });
    await expect(campaignRow).toBeVisible();
    // New campaigns start ACTIVE; the row shows the channel and the agent.
    await expect(campaignRow.getByText("Activa")).toBeVisible();
    await expect(campaignRow.getByText(`Voz IA · ${agentName}`)).toBeVisible();

    // --- 11.3 Pause the campaign, verify the status badge changes -------------
    await campaignRow.getByRole("button").last().click();
    await page.getByRole("button", { name: "Pausar" }).click();
    await expect(campaignRow.getByText("Pausada")).toBeVisible();

    // --- 11.4 Edit the campaign — rename it and add Saturday ----------------
    await campaignRow.getByRole("button").last().click();
    await page.getByRole("button", { name: "Editar" }).click();
    const editedName = `${campaignName} (editada)`;
    await page.getByLabel("Nombre de la campaña").fill(editedName);
    // Toggle Saturday on (currently Mon + Fri selected).
    await page.getByRole("button", { name: "Sáb", exact: true }).click();
    await page.getByRole("button", { name: "Guardar cambios" }).click();

    const editedRow = page.locator("tr", { hasText: editedName });
    await expect(editedRow).toBeVisible();

    // --- 11.5 Campaign detail shows portfolio, schedule, and updated days ----
    await editedRow.getByText(editedName).click();
    await expect(page).toHaveURL(/\/campaigns\/[a-f0-9-]+$/);
    await expect(page.getByRole("heading", { name: editedName })).toBeVisible();
    await expect(page.getByText(portfolioName)).toBeVisible();
    await expect(page.getByText("09:00 – 18:00")).toBeVisible();
    // Mon + Fri + Sat doesn't match a named set → explicit list.
    await expect(page.getByRole("img", { name: "Lun, Vie, Sáb" })).toBeVisible();

    // The agent's row opens the agent, whose short prompt shows whole.
    await page.getByRole("link", { name: new RegExp(agentName) }).click();
    await expect(page).toHaveURL(/\/agent-templates\/[a-f0-9-]+$/);
    await expect(page.getByText("Sé cordial y claro.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ver todo" })).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: new RegExp(editedName.slice(0, 12)) })
    ).toBeVisible();
  });

  test("SMS agent template — create form variant and detail (no sync badge)", async ({ page }) => {
    const owner = newOwner("sms-agent");
    const stamp = Date.now();
    const agentName = `Recordatorio ${stamp}`;
    const body = "Hola {{firstName}}, su saldo es {{outstandingBalance}}.";

    await signUpAndEnter(page, owner, `WS ${stamp}`);

    await page.getByRole("link", { name: "Agentes IA" }).click();
    await expect(page).toHaveURL(/\/agent-templates$/);
    // The channel is picked first, in its own dialog; SMS opens the text-channel form (no voice).
    await startNewAgent(page, "SMS");
    await page.getByLabel("Nombre del agente").fill(agentName);
    await expect(page.getByLabel("Voz", { exact: true })).toHaveCount(0);
    await page.getByLabel("Cuerpo del mensaje").fill(body);
    await page.getByLabel(/ID de remitente/).fill("DEMO");
    await page.getByRole("button", { name: "Crear agente" }).click();

    const row = page.locator("tr", { hasText: agentName });
    await expect(row).toBeVisible();
    await expect(row.getByText("SMS", { exact: true })).toBeVisible();

    // Detail: text-channel config rows, and NO Fonoster sync badge/action.
    await row.getByText(agentName).click();
    await expect(page).toHaveURL(/\/agent-templates\/[a-f0-9-]+$/);
    await expect(page.getByText(body)).toBeVisible();
    await expect(page.getByText("DEMO")).toBeVisible();
    await expect(page.getByText("Sincronizado")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sincronizar" })).toHaveCount(0);
  });
});
