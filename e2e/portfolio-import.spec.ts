import { test, expect, type Page } from "@playwright/test";
import {
  authHeaders,
  createPortfolio,
  importCsv,
  newOwner,
  postMutation,
  signUpAndEnter
} from "./helpers.js";

/** Calls a tRPC query with the console's own session, and returns its data. */
async function query(page: Page, procedure: string, input: unknown) {
  const encoded = encodeURIComponent(JSON.stringify({ 0: input }));
  const res = await page.request.get(`/trpc/${procedure}?batch=1&input=${encoded}`, {
    headers: await authHeaders(page)
  });
  expect(res.ok(), `${procedure}: ${await res.text()}`).toBeTruthy();
  const data = (await res.json())[0].result.data;
  return data.json ?? data;
}

type StoredAccount = {
  externalId: string;
  outstandingBalance: number;
  daysPastDue: number;
  installmentAmount: number | null;
};

/** The accounts in the portfolio, by externalId. */
async function stored(page: Page, portfolioId: string): Promise<Record<string, StoredAccount>> {
  const { items } = await query(page, "portfolios.listAccounts", {
    portfolioId,
    limit: 50,
    offset: 0
  });
  return Object.fromEntries((items as StoredAccount[]).map((a) => [a.externalId, a]));
}

/** Seeds accounts through `portfolios.sync`, as an integrator would. */
async function seed(page: Page, portfolioId: string, ids: string[]) {
  const res = await postMutation(page, "portfolios.sync", {
    portfolioId,
    missingAccounts: "KEEP",
    accounts: ids.map((externalId) => ({
      externalId,
      status: "IN_PORTFOLIO",
      fullName: `Cliente ${externalId}`,
      outstandingBalance: 12600,
      outstandingPrincipal: null,
      phone: "+18095550123",
      missedInstallments: 3,
      installmentAmount: 4200
    }))
  });
  expect(res.status(), await res.text()).toBe(200);
}

function csvFile(name: string, text: string) {
  return { name, mimeType: "text/csv", buffer: Buffer.from(text) };
}

/** Every `portfolios.sync` request body the console sends from now on. */
function syncRequests(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/trpc/portfolios.sync?")) {
      const body = request.postDataJSON() as Record<string, { json?: unknown }>;
      bodies.push((body[0].json ?? body[0]) as Record<string, unknown>);
    }
  });
  return bodies;
}

/**
 * The console's CSV import through `portfolios.sync` (#291): what happens to the accounts not in
 * the file, the review from a dry run, file errors, a failed call, and the remove dialog's
 * payment. Assumes the dev stack is running (see playwright.config.ts).
 */
test.describe("portfolio import", () => {
  test("reviews an import before saving it, and saves it on Importar", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("import"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    await seed(page, portfolioId, ["IM-1", "IM-2", "IM-3", "IM-4", "IM-5"]);
    const requests = syncRequests(page);

    await page.reload();
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles(
        csvFile(
          "cuentas-dic.csv",
          "loan_id,status,full_name,outstanding_balance,days_past_due,terms_amount\n" +
            "IM-1,,Ana E2E,9000,15.0,4200\n" +
            "IM-2,,Luis E2E,-100,4,4200\n" +
            "IM-NEW,,Rosa E2E,5000,1,4200\n"
        )
      );
    await expect(page.getByText("3 cuentas", { exact: true })).toBeVisible();

    // --- Storyboard 1: Revisar waits for a choice ---------------------------------------------
    const reviewButton = page.getByRole("button", { name: "Revisar", exact: true });
    await expect(reviewButton).toBeDisabled();
    await page.getByRole("radio", { name: /^Salen de la cartera/ }).check();
    await expect(reviewButton).toBeEnabled();

    // --- Storyboard 2: a dry run; the 3 missing accounts would leave, nothing is saved yet -----
    await reviewButton.click();
    const review = page.getByRole("dialog", { name: "Revisar importación" });
    await expect(
      review.getByText("1 nueva · 1 actualizada · 0 vuelven · 0 sin cambios")
    ).toBeVisible();
    await expect(review.getByText("Salen por no estar en el archivo: 3")).toBeVisible();
    await expect(review.getByText("1 fila con errores no se importará:")).toBeVisible();
    await expect(
      review.getByText("fila 3 · IM-2 · outstanding_balance no es válido")
    ).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0].dryRun).toBe(true);
    expect(Object.keys(await stored(page, portfolioId)).sort()).toEqual([
      "IM-1",
      "IM-2",
      "IM-3",
      "IM-4",
      "IM-5"
    ]);

    // --- Importar sends the same input without dryRun ------------------------------------------
    await review.getByRole("button", { name: "Importar", exact: true }).click();
    const done = page.getByRole("dialog", { name: "Importación completada" });
    await expect(done.getByText("Salieron")).toBeVisible();
    await expect(done.getByText("Sin cambios", { exact: true })).toBeVisible();
    await expect(done.getByText("Las que no están salen")).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual({ ...requests[0], dryRun: undefined });
    await done.getByRole("button", { name: "Cerrar", exact: true }).click();

    const after = await stored(page, portfolioId);
    expect(Object.keys(after).sort()).toEqual(["IM-1", "IM-2", "IM-NEW"]);
    // 15.0 in a count is 15; terms_amount stores the installment amount.
    expect(after["IM-1"].daysPastDue).toBe(15);
    expect(after["IM-1"].installmentAmount).toBe(4200);
    // The rejected row keeps its account as it was.
    expect(after["IM-2"].outstandingBalance).toBe(12600);

    // --- The new header name stores the same field ---------------------------------------------
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    await importCsv(
      page,
      csvFile(
        "cuentas-ene.csv",
        "loan_id,full_name,outstanding_balance,installment_amount\nIM-NEW,Rosa E2E,5000,3100\n"
      )
    );
    expect((await stored(page, portfolioId))["IM-NEW"].installmentAmount).toBe(3100);
  });

  test("a file error is shown before anything is sent, and a failed call blocks Importar", async ({
    page
  }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("import-errors"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    await seed(page, portfolioId, ["IE-1", "IE-2"]);
    const requests = syncRequests(page);

    await page.reload();
    await page.getByRole("button", { name: "Sincronizar CSV" }).click();
    const dialog = page.getByRole("dialog", { name: "Importar cuentas" });
    await page.getByRole("radio", { name: /^Salen de la cartera/ }).check();

    // --- Storyboard 4: file errors -------------------------------------------------------------
    await page
      .locator('input[type="file"]')
      .setInputFiles(
        csvFile("a.csv", "loan_id,full_name,outstanding_balance,phone\nIE-1,Ana,1,2\n")
      );
    await expect(dialog.getByText("No se pudo leer el archivo")).toBeVisible();
    await expect(dialog.getByText("Columna desconocida: phone")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Revisar", exact: true })).toBeDisabled();

    await page
      .locator('input[type="file"]')
      .setInputFiles(csvFile("b.csv", "loan_id,days_past_due\nIE-1,15.5\n"));
    await expect(
      dialog.getByText("Fila 2, days_past_due: 15.5 no es un número entero")
    ).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Revisar", exact: true })).toBeDisabled();
    expect(requests).toEqual([]);

    // --- Storyboard 5: only leaving rows under "Salen de la cartera" fail the call -------------
    await page
      .locator('input[type="file"]')
      .setInputFiles(csvFile("c.csv", "loan_id,status\nIE-1,CAUGHT_UP\n"));
    await dialog.getByRole("button", { name: "Revisar", exact: true }).click();
    const review = page.getByRole("dialog", { name: "Revisar importación" });
    await expect(review.getByText("No se puede importar este archivo")).toBeVisible();
    await expect(review.getByText(/^Ninguna cuenta del archivo está en la cartera/)).toBeVisible();
    await expect(review.getByRole("button", { name: "Importar", exact: true })).toBeDisabled();
    expect(Object.keys(await stored(page, portfolioId)).sort()).toEqual(["IE-1", "IE-2"]);
  });

  test("removing an account as Al día stores one console payment, even on retry", async ({
    page
  }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("import-remove"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    await seed(page, portfolioId, ["RM-1", "RM-2"]);
    const { timezone } = await query(page, "workspaceSettings.get", undefined);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
    const requests = syncRequests(page);
    await page.reload();

    const remove = async (id: string) => {
      await page
        .locator("tr", { hasText: `Cliente ${id}` })
        .getByRole("button", { name: "Acciones" })
        .click();
      await page.getByRole("button", { name: "Quitar de la cartera" }).click();
      return page.getByRole("dialog", { name: `¿Quitar a Cliente ${id}?` });
    };

    // --- Al día, 3 × 4,200: the first call is saved but its answer is lost ---------------------
    let dialog = await remove("RM-1");
    await dialog.getByRole("radio", { name: /^Al día/ }).check();
    await expect(dialog.getByText(/12,600/)).toBeVisible();
    await page.route("**/trpc/portfolios.sync?*", async (route) => {
      await route.fetch();
      await route.abort();
    });
    await dialog.getByRole("button", { name: "Quitar cuenta" }).click();
    await expect(dialog.getByText("No se pudo quitar la cuenta. Intenta de nuevo.")).toBeVisible();
    await page.unroute("**/trpc/portfolios.sync?*");

    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("portfolios.sync?")),
      dialog.getByRole("button", { name: "Quitar cuenta" }).click()
    ]);
    await expect(dialog).toBeHidden();
    const [first, retry] = requests;
    expect(first).toEqual({
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [{ externalId: "RM-1", status: "CAUGHT_UP" }],
      recentPayments: [
        {
          externalId: "RM-1",
          paymentId: expect.stringMatching(/^console-[0-9a-f-]{36}$/),
          date: today,
          amount: 12600
        }
      ]
    });
    expect(retry).toEqual(first);
    const data = (await response.json())[0].result.data;
    expect((data.json ?? data).recentPayments.created).toBe(0);
    expect(Object.keys(await stored(page, portfolioId))).toEqual(["RM-2"]);

    // --- Castigada stores no payment -------------------------------------------------------------
    dialog = await remove("RM-2");
    await dialog.getByRole("radio", { name: /^Castigada/ }).check();
    await dialog.getByRole("button", { name: "Quitar cuenta" }).click();
    await expect(dialog).toBeHidden();
    expect(requests[2]).toEqual({
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [{ externalId: "RM-2", status: "WRITTEN_OFF" }]
    });
  });
});
