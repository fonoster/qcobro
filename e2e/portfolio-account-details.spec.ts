import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createPortfolio, importCsv, newOwner, postMutation, signUpAndEnter } from "./helpers.js";

const CSV = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "accounts.csv");

/**
 * Portfolio account detail golden path: import an account, open its "Ver detalle"
 * dialog, confirm the basic fields render and "Ver metadata" is collapsed by default,
 * then expand it and confirm it reveals record fields not shown in the basic summary.
 * Assumes the dev stack is running (see playwright.config.ts).
 */
test.describe("portfolio account details", () => {
  test("Ver detalle dialog shows basics + collapsed Ver metadata with the rest of the record", async ({
    page
  }) => {
    const owner = newOwner("account-details");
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
    await expect(page.getByText(portfolioName)).toBeVisible();

    await page.getByText(portfolioName).click();
    await expect(page).toHaveURL(/\/portfolios\/[a-f0-9-]+$/);
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    await importCsv(page, CSV);
    await expect(page.getByText("María E2E")).toBeVisible();

    const accountRow = page.locator("tr", { hasText: "María E2E" });
    await accountRow.getByRole("button").last().click();
    await page.getByRole("button", { name: "Ver cuenta" }).click();

    await expect(page.getByRole("heading", { name: "María E2E" })).toBeVisible();

    // Basic fields are visible in the dialog (last match — the table row has the same
    // balance/phone as subtext); "Ver metadata" is present but collapsed.
    // Money now renders through the workspace formatter (currency symbol + grouping), e.g.
    // "US$4,800" — anchoring on a bare "4800" prefix stopped matching when that landed.
    await expect(page.getByText(/4,800/).last()).toBeVisible();
    await expect(page.getByText("+1 785 317 8070").last()).toBeVisible();
    const viewMore = page.getByRole("button", { name: "Ver metadata" });
    await expect(viewMore).toBeVisible();
    await expect(page.getByText(/"principalAmount"/)).not.toBeVisible();

    // Expanding reveals record fields not in the basic summary.
    await viewMore.click();
    await expect(page.getByText(/"missedInstallments"/)).toBeVisible();

    // The drawer's actions open the row menu's overlays.
    await expect(page.getByText("Sin gestiones todavía")).toBeVisible();
    await page.getByRole("button", { name: "Contactar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Contactar manualmente" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "María E2E" })).toHaveCount(0);
    await page.getByRole("button", { name: "Cancelar" }).click();

    // Clicking the row opens the same drawer; on a short window it scrolls, with every row of
    // its lists whole.
    await page.setViewportSize({ width: 1280, height: 500 });
    await expect(accountRow).toHaveCSS("cursor", "pointer");
    await accountRow.getByText("María E2E").click();
    const drawer = page.getByRole("dialog", { name: "María E2E" });
    await expect(drawer.getByText("Última gestión")).toBeVisible();
    const cut = await drawer
      .locator("ul")
      .evaluateAll((lists) => lists.filter((l) => l.scrollHeight > l.clientHeight).length);
    expect(cut).toBe(0);
  });

  test("finds, corrects and removes one account in a portfolio of several pages", async ({
    page
  }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("account-actions"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);

    // 60 accounts in two pages of 50. "Zoila Pérez" sorts last, on page 2.
    const filler = Array.from({ length: 57 }, (_, i) => {
      const n = String(i + 1).padStart(3, "0");
      return {
        externalId: `WO-${n}`,
        status: "IN_PORTFOLIO",
        fullName: `Cliente ${n}`,
        outstandingBalance: 100,
        outstandingPrincipal: null
      };
    });
    const perez = ["Ana Pérez", "Luis PEREZ", "Zoila Pérez"].map((fullName, i) => ({
      externalId: `LN-${i + 1}`,
      status: "IN_PORTFOLIO",
      fullName,
      phone: `+1809555010${i}`,
      outstandingBalance: 12600,
      outstandingPrincipal: null,
      missedInstallments: 3,
      installmentAmount: 4200
    }));
    const sync = await postMutation(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "REMOVE",
      accounts: [...filler, ...perez]
    });
    expect(sync.status(), await sync.text()).toBe(200);
    await page.reload();
    await expect(page.getByText("Mostrando 1–50 de 60 cuentas")).toBeVisible();

    const search = page.getByPlaceholder("Buscar por nombre, ID o teléfono");
    const rows = page.locator("tbody tr");
    const rowMenu = async (name: string, action: string) => {
      await page.locator("tr", { hasText: name }).getByRole("button", { name: "Acciones" }).click();
      const item = page.getByRole("button", { name: action });
      await expect(item).toBeInViewport({ ratio: 1 });
      await item.click();
    };

    // --- The last row's menu opens upward, so its last action can be reached -----------------
    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByText("Mostrando 51–60 de 60 cuentas")).toBeVisible();
    await rowMenu("Zoila Pérez", "Quitar de la cartera");
    await page.getByRole("button", { name: "Cancelar" }).click();

    // --- Search from page 2 covers the whole portfolio ---------------------------------------
    await search.fill("perez");
    await expect(page.getByText("Mostrando 1–3 de 3 cuentas")).toBeVisible();
    await expect(page.getByText("3 cuentas", { exact: true })).toBeVisible();
    await expect(rows).toHaveCount(3);
    await expect(page.getByText("60 cuentas activas")).toBeVisible();

    await search.fill("LN-99999");
    await expect(page.getByText("Ninguna cuenta coincide con “LN-99999”.")).toBeVisible();
    await expect(page.getByText("0 cuentas", { exact: true })).toBeVisible();
    await expect(page.getByText(/^Mostrando/)).toHaveCount(0);

    // --- A failed load says so and can be retried ---------------------------------------------
    await page.route("**/trpc/*listAccounts*", (route) => route.abort());
    await search.fill("LN-3");
    await expect(page.getByText("No se pudieron cargar las cuentas.")).toBeVisible();
    await page.unroute("**/trpc/*listAccounts*");
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("Zoila Pérez");

    // --- Edit: an invalid phone is refused before sending; a failure keeps what was typed -----
    const updates: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("portfolios.updateAccount")) updates.push(request.url());
    });
    await rowMenu("Zoila Pérez", "Editar contacto");
    const drawer = page.getByRole("dialog", { name: "Editar contacto" });
    await drawer.getByLabel("Teléfono").fill("809 301");
    await drawer.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(drawer.getByText("Escribe un teléfono válido con código de país.")).toBeVisible();
    expect(updates).toEqual([]);

    await drawer.getByLabel("Teléfono").fill("+1 (809) 301-2345");
    await page.route("**/trpc/portfolios.updateAccount*", (route) => route.abort());
    await drawer.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(
      drawer.getByText("No se pudieron guardar los cambios. Intenta de nuevo.")
    ).toBeVisible();
    await expect(drawer.getByLabel("Teléfono")).toHaveValue("+1 (809) 301-2345");
    await page.unroute("**/trpc/portfolios.updateAccount*");
    await drawer.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(drawer).toBeHidden();
    await expect(rows).toContainText("+1 809 301 2345");

    // --- Remove as Al día: payment, totals and the bulk selection update without a reload ------
    await rows.getByRole("checkbox").check();
    await expect(page.getByText("1 seleccionados")).toBeVisible();
    await rowMenu("Zoila Pérez", "Quitar de la cartera");
    const dialog = page.getByRole("dialog", { name: "¿Quitar a Zoila Pérez?" });
    const confirm = dialog.getByRole("button", { name: "Quitar cuenta" });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("radio", { name: /^Al día/ }).check();
    await expect(dialog.getByText(/12,600/)).toBeVisible();

    await dialog.getByLabel("Cuotas pagadas").fill("1.5");
    await dialog.getByLabel(/^Monto por cuota/).fill("");
    await confirm.click();
    await expect(dialog.getByText("Escribe cuántas cuotas pagó.")).toBeVisible();
    await expect(dialog.getByText("Escribe el monto por cuota.")).toBeVisible();
    await dialog.getByLabel("Cuotas pagadas").fill("3");
    await dialog.getByLabel(/^Monto por cuota/).fill("4200");

    await page.route("**/trpc/portfolios.sync?*", (route) => route.abort());
    await confirm.click();
    await expect(dialog.getByText("No se pudo quitar la cuenta. Intenta de nuevo.")).toBeVisible();
    await page.unroute("**/trpc/portfolios.sync?*");
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("portfolios.sync?")),
      confirm.click()
    ]);
    const data = (await response.json())[0].result.data;
    const result = data.json ?? data;
    expect(result.accounts.left.CAUGHT_UP).toBe(1);
    expect(result.recentPayments.created).toBe(1);
    await expect(dialog).toBeHidden();
    await expect(page.getByText("59 cuentas activas")).toBeVisible();
    await expect(page.getByText("1 seleccionados")).toBeHidden();
    await expect(page.getByText("Ninguna cuenta coincide con “LN-3”.")).toBeVisible();
  });
});
