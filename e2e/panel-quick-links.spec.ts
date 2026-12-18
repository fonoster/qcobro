import { test, expect } from "@playwright/test";
import { newOwner, signUpAndEnter } from "./helpers.js";

/** The Panel's quick links open the flow they name, not just its page. */
test("panel quick links open their create flows", async ({ page }) => {
  const stamp = Date.now();
  await signUpAndEnter(page, newOwner("accesos"), `WS ${stamp}`);
  const links = page.getByRole("region", { name: "Accesos rápidos" });

  // Nothing is pending in a new workspace, so there is no attention section.
  await expect(links).toBeVisible();
  await expect(page.getByRole("region", { name: "Requiere atención" })).toHaveCount(0);

  await links.getByRole("link", { name: "Nueva campaña" }).click();
  await expect(page.getByRole("dialog", { name: "Nueva campaña" })).toBeVisible();
  // The flag is dropped on arrival, so a reload doesn't reopen the form.
  await expect(page).toHaveURL(/\/campaigns$/);

  // Every channel's form opens in the drawer, after the picker.
  await page.goto("/");
  await links.getByRole("link", { name: "Nuevo agente" }).click();
  await page.getByRole("radio", { name: /^SMS/ }).check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("dialog").getByLabel("Nombre")).toBeVisible();

  // An import needs a cartera: without one it offers to create it, with one it asks which.
  await page.goto("/");
  await links.getByRole("link", { name: "Importar CSV" }).click();
  const picker = page.getByRole("dialog", { name: "Importar CSV" });
  await picker.getByRole("button", { name: "Nueva cartera" }).click();
  await page.getByLabel("Nombre de la cartera").fill(`Cartera ${stamp}`);
  await page.getByLabel("ID del cliente").fill(`cli-${stamp}`);
  await page.getByRole("button", { name: "Crear cartera" }).click();
  await expect(page.getByText(`Cartera ${stamp}`)).toBeVisible();
  await page.goto("/");
  await links.getByRole("link", { name: "Importar CSV" }).click();
  await picker.getByLabel("Cartera").selectOption({ label: `Cartera ${stamp}` });
  await picker.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("dialog", { name: "Importar cuentas" })).toBeVisible();

  await page.goto("/");
  await links.getByRole("link", { name: "Gestiones" }).click();
  await expect(page.getByRole("heading", { name: "Gestiones" })).toBeVisible();
});
