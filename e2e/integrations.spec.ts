import { test, expect } from "@playwright/test";
import { newOwner, signUpAndEnter } from "./helpers.js";

/**
 * Integraciones: one row per integration, each managed in its drawer. Meta is never called: the
 * integration's reads are answered here, so each connection state can be shown.
 */
test("WhatsApp connects from a drawer, with Meta's own connection still disabled", async ({
  page
}) => {
  const stamp = Date.now();
  await signUpAndEnter(page, newOwner("integrations"), `WS ${stamp}`);
  await page.getByRole("link", { name: "Integraciones" }).click();
  await expect(page.getByRole("heading", { name: "WhatsApp Business" })).toBeVisible();

  await page.getByRole("button", { name: "Conectar", exact: true }).click();
  await expect(page.getByText("Próximamente")).toBeVisible();
  await expect(page.getByRole("button", { name: "Conectar WhatsApp" })).toBeDisabled();

  // The first access token is required.
  const connect = page.locator("form").getByRole("button", { name: "Conectar", exact: true });
  await page.getByLabel("WABA ID").fill("102938475610293");
  await page.getByLabel("Token de verificación (webhook)").fill("qcobro_webhook_e2e");
  await expect(connect).toBeDisabled();
  await page.getByLabel("Token de acceso").fill("EAAG-e2e");
  await expect(connect).toBeEnabled();
});

test("credentials Meta rejects ask to check the connection", async ({ page }) => {
  const stamp = Date.now();
  await signUpAndEnter(page, newOwner("integrations-check"), `WS ${stamp}`);
  await page.route(/\/trpc\/.*whatsAppIntegration\.get/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const paths = new URL(route.request().url()).pathname.split("/trpc/")[1].split(",");
    const at = paths.indexOf("whatsAppIntegration.get");
    (Array.isArray(body) ? body[at] : body).result.data = {
      connected: false,
      wabaId: "102938475610293",
      verifyToken: "qcobro_webhook_e2e",
      defaultLanguage: "es_DO"
    };
    await route.fulfill({ response, json: body });
  });
  await page.getByRole("link", { name: "Integraciones" }).click();
  await expect(page.getByText("Revisa la conexión")).toBeVisible();

  await page.getByRole("button", { name: "Administrar" }).click();
  await expect(page.getByRole("button", { name: "Agregar número" })).toBeDisabled();
  await page.getByRole("button", { name: "Editar credenciales" }).click();
  await expect(page.getByLabel("WABA ID")).toHaveValue("102938475610293");
  // The stored token never comes back; blank keeps it.
  await expect(page.getByLabel(/Token de acceso/)).toHaveValue("");
  await expect(page.getByRole("button", { name: "Guardar" })).toBeEnabled();
});
