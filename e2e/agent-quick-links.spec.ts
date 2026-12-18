import { test, expect } from "@playwright/test";
import { newOwner, openNav, signUpAndEnter } from "./helpers.js";

/** Each "Crear un agente" tile opens its own channel's form, without the channel picker. */
test("agent quick links open each channel's form", async ({ page }) => {
  await signUpAndEnter(page, newOwner("agentes"), `WS ${Date.now()}`);
  await openNav(page, "Agentes IA");
  const tiles = page.getByRole("region", { name: "Crear un agente" });

  for (const channel of ["Voz IA", "Voz pregrabada", "SMS", "WhatsApp", "Correo"]) {
    await tiles.getByRole("button", { name: channel, exact: true }).click();
    const form = page.getByRole("dialog", { name: `Nuevo agente · ${channel}` });
    await expect(form).toBeVisible();
    await expect(form.getByRole("radio")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(form).toBeHidden();
  }
});
