import { test, expect, type Page } from "@playwright/test";
import { newOwner, signUpAndEnter } from "./helpers.js";

const API = "http://localhost:3000";

/** The session's tRPC headers, read from the console's own storage. */
async function authHeaders(page: Page): Promise<Record<string, string>> {
  const auth = await page.evaluate(() => ({
    token: localStorage.getItem("accessToken"),
    workspace: localStorage.getItem("workspace")
  }));
  return { Authorization: `Bearer ${auth.token}`, "x-workspace": auth.workspace ?? "" };
}

/** Calls a tRPC mutation the way the console's batch link does, and returns its data. */
async function mutate(page: Page, path: string, input: unknown): Promise<unknown> {
  const res = await page.request.post(`/trpc/${path}?batch=1`, {
    headers: await authHeaders(page),
    data: { 0: input }
  });
  expect(res.ok(), `${path}: ${await res.text()}`).toBeTruthy();
  const data = (await res.json())[0].result.data;
  return data.json ?? data;
}

/** Calls a tRPC query and returns its data. */
async function query<T>(page: Page, path: string, input: unknown): Promise<T> {
  const res = await page.request.get(
    `/trpc/${path}?batch=1&input=${encodeURIComponent(JSON.stringify({ 0: input }))}`,
    { headers: await authHeaders(page) }
  );
  expect(res.ok(), `${path}: ${await res.text()}`).toBeTruthy();
  const data = (await res.json())[0].result.data;
  return (data.json ?? data) as T;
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

const entry = (externalId: string, fullName: string) => ({
  externalId,
  status: "IN_PORTFOLIO",
  fullName,
  phone: "+525500000099",
  outstandingBalance: 5000,
  outstandingPrincipal: 4000,
  missedInstallments: 1
});

/** Puts the accounts in the portfolio and returns their ids by externalId. */
async function seedAccounts(
  page: Page,
  portfolioId: string,
  entries: ReturnType<typeof entry>[]
): Promise<Record<string, string>> {
  const saved = (await mutate(page, "portfolios.sync", {
    portfolioId,
    missingAccounts: "KEEP",
    accounts: entries
  })) as { rejected: unknown[] };
  expect(saved.rejected).toEqual([]);
  const { items } = await query<{ items: { id: string; externalId: string }[] }>(
    page,
    "portfolios.listAccounts",
    { portfolioId, limit: 50, offset: 0 }
  );
  return Object.fromEntries(items.map((a) => [a.externalId, a.id]));
}

/** Records a delivered gestión now, as an integrator would. */
async function deliveredGestion(page: Page, portfolioAccountId: string, ref: string) {
  const log = await page.request.post(`${API}/api/contact-logs`, {
    data: {
      portfolioAccountId,
      agentType: "VOICE_AI",
      contactedAt: new Date().toISOString(),
      delivery: "DELIVERED",
      path: "ENGAGED",
      channelData: { to: "+525500000099", providerRef: ref }
    }
  });
  expect(log.ok(), await log.text()).toBeTruthy();
}

async function todayInWorkspace(page: Page): Promise<string> {
  const { timezone } = await query<{ timezone: string }>(page, "workspaceSettings.get", undefined);
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
}

/**
 * Recuperado on Inicio and Carteras adds up the payments the client sends in `portfolios.sync`,
 * on their own dates. A payment is "con gestión" with a delivered gestión of the loan on its
 * date or in the 7 days before. A status, a lower balance or an exit adds no money. Assumes the
 * dev stack is running (see playwright.config.ts).
 */
test.describe("Recuperado adds only payments", () => {
  test("shows the empty state, then this month's payments with and without gestión", async ({
    page
  }) => {
    const stamp = Date.now();
    const portfolioName = `Cartera ${stamp}`;
    await signUpAndEnter(page, newOwner("recuperado"), `WS ${stamp}`);

    // --- Empty: no payments in the period ------------------------------------------------
    const card = page.getByRole("group", { name: "Recuperado" });
    const filter = page.getByRole("radiogroup", { name: "Período" });
    await expect(filter.getByRole("radio", { name: "Este mes" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await expect(card.getByRole("combobox")).toHaveCount(0);
    await expect(card.getByText("—", { exact: true })).toBeVisible();
    await expect(card.getByText("Sin pagos en el período")).toBeVisible();

    // --- Seed: three accounts, a delivered gestión on two, then three payments ------------
    const portfolioId = await createPortfolio(page, portfolioName, `cli-${stamp}`);
    const ids = await seedAccounts(page, portfolioId, [
      entry("REC-1", "Ana Gestión"),
      entry("REC-2", "Luis Gestión"),
      entry("REC-3", "Rosa Sin Gestión")
    ]);
    await deliveredGestion(page, ids["REC-1"]!, `call-${stamp}-1`);
    await deliveredGestion(page, ids["REC-2"]!, `call-${stamp}-2`);

    // A status alone adds nothing: REC-3 leaves as PAID_OFF without a payment.
    await mutate(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [{ externalId: "REC-3", status: "PAID_OFF" }]
    });
    await page.getByRole("link", { name: "Panel" }).click();
    await expect(card.getByText("Sin pagos en el período")).toBeVisible();

    const today = await todayInWorkspace(page);
    await mutate(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [],
      recentPayments: [
        { externalId: "REC-1", paymentId: `RC-${stamp}-1`, date: today, amount: 2000 },
        { externalId: "REC-2", paymentId: `RC-${stamp}-2`, date: today, amount: 3000 },
        { externalId: "REC-3", paymentId: `RC-${stamp}-3`, date: today, amount: 1500 }
      ]
    });

    // --- Inicio: the payments con gestión, and the line for those without ----------------
    await page.reload();
    await expect(card.getByText(/5,000/)).toBeVisible();
    await expect(card.getByText("2 pagos con gestión")).toBeVisible();
    await expect(card.getByText(/^Sin gestión reciente: .*1,500 · 1 pago$/)).toBeVisible();

    // Progreso por cartera counts the payments with and without gestión, over the principal the
    // two active accounts still owe (REC-3 left): 6,500 / 8,000.
    const progress = page.getByRole("region", { name: "Progreso por cartera" });
    await expect(progress.getByText(/^81\.25%$/)).toBeVisible();
    await expect(progress.getByText(/6,500$/)).toBeVisible();

    // --- Hoy and 7 d: today's payments are in both windows -------------------------------
    for (const option of ["Hoy", "7 d"]) {
      await filter.getByRole("radio", { name: option }).click();
      await expect(card.getByText(/5,000/)).toBeVisible();
      await expect(card.getByText("2 pagos con gestión")).toBeVisible();
    }

    // --- Personalizado, last month: no payment is dated then -----------------------------
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const ym = lastMonth.toISOString().slice(0, 7);
    await filter.getByRole("radio", { name: "Personalizado" }).click();
    await page.getByLabel("Desde").fill(`${ym}-01`);
    await page.getByLabel("Hasta").fill(`${ym}-20`);
    await expect(card.getByText("—", { exact: true })).toBeVisible();
    await expect(card.getByText("Sin pagos en el período")).toBeVisible();
    await expect(card.getByText(/Sin gestión reciente/)).toHaveCount(0);
    // Before the first daily total, with every account sending principal.
    await expect(progress.getByText(/^—$/)).toBeVisible();
    await expect(progress.getByText(/^\D*0$/)).toBeVisible();
    await expect(
      progress.getByText("Sin datos de capital pendiente en el período", { exact: true })
    ).toBeVisible();
    await expect(progress.getByRole("progressbar")).toHaveCount(0);

    // --- Carteras: the current month's payments con gestión per portfolio ----------------
    await page.getByRole("link", { name: "Carteras" }).click();
    await expect(page.getByRole("columnheader", { name: "Recuperado · mes" })).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(portfolioName) })).toContainText("5,000");
  });

  test("counts payments, in the singular for one", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("recuperado-uno"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    const ids = await seedAccounts(page, portfolioId, [
      entry("REC-4", "Rosa Sin Gestión"),
      entry("REC-5", "Pedro Gestión")
    ]);
    const today = await todayInWorkspace(page);
    const card = page.getByRole("group", { name: "Recuperado" });

    // Only a payment without gestión: RD$ 0 con gestión, and its own line.
    await mutate(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [],
      recentPayments: [
        { externalId: "REC-4", paymentId: `RC-${stamp}-4`, date: today, amount: 1250 }
      ]
    });
    await page.getByRole("link", { name: "Panel" }).click();
    await expect(card.getByText(/^\D*0$/)).toBeVisible();
    await expect(card.getByText("0 pagos con gestión")).toBeVisible();
    await expect(card.getByText(/^Sin gestión reciente: .*1,250 · 1 pago$/)).toBeVisible();

    // One payment con gestión.
    await deliveredGestion(page, ids["REC-5"]!, `call-${stamp}-5`);
    await mutate(page, "portfolios.sync", {
      portfolioId,
      missingAccounts: "KEEP",
      accounts: [],
      recentPayments: [
        { externalId: "REC-5", paymentId: `RC-${stamp}-5`, date: today, amount: 900 }
      ]
    });
    await page.reload();
    await expect(card.getByText("1 pago con gestión")).toBeVisible();
    await expect(card.getByText(/900/)).toBeVisible();
  });
});

/**
 * Progreso por cartera: what each portfolio collected in the period, with or without gestión, over
 * its average outstanding principal, as `recovery.summary` computes it.
 */
test.describe("Progreso por cartera", () => {
  const region = (page: Page) => page.getByRole("region", { name: "Progreso por cartera" });
  /** Any figure or sentence of a row. The caption's lone "%" doesn't match. */
  const figures = /—|\d\s?%|capital pendiente de \d|Sin datos de capital|Calculado con/;

  /** A new workspace with one portfolio whose accounts owe the given principals. */
  async function setUp(page: Page, tag: string, principals: (number | null)[]) {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner(tag), `WS ${stamp}`);
    const portfolioName = `Cartera ${stamp}`;
    const portfolioId = await createPortfolio(page, portfolioName, `cli-${stamp}`);
    const ids = await seedAccounts(
      page,
      portfolioId,
      principals.map((outstandingPrincipal, i) => ({
        ...entry(`PR-${i + 1}`, `Cuenta ${i + 1}`),
        outstandingPrincipal: outstandingPrincipal as number
      }))
    );
    const today = await todayInWorkspace(page);
    const pay = (externalId: string, amount: number) =>
      mutate(page, "portfolios.sync", {
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [],
        recentPayments: [
          { externalId, paymentId: `PG-${externalId}-${amount}`, date: today, amount }
        ]
      });
    return { ids, portfolioName, pay, today };
  }

  test("progress: rate over average principal", async ({ page }) => {
    // PR-2 owes no principal, so the portfolio's total is PR-1's 90,000.
    const { ids, portfolioName, pay } = await setUp(page, "progreso", [90_000, 0]);
    await deliveredGestion(page, ids["PR-1"]!, `call-${Date.now()}`);
    await pay("PR-1", 6000);
    await pay("PR-2", 3000);

    await page.getByRole("link", { name: "Panel" }).click();
    const filter = page.getByRole("radiogroup", { name: "Período" });
    await filter.getByRole("radio", { name: "Hoy" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^10\.00%$/)).toBeVisible();
    await expect(progress.getByText(/9,000$/)).toBeVisible();
    await expect(
      progress.getByText(
        "Lo cobrado en el período, con o sin gestión, sobre el capital pendiente promedio.",
        { exact: true }
      )
    ).toBeVisible();
    await expect(progress.getByRole("progressbar", { name: portfolioName })).toBeVisible();
    await expect(progress.getByText(/Calculado con/)).toHaveCount(0);

    // --- While a period's figures load, the row is only its name -------------------------
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/recovery\.summary/, async (route) => {
      await held;
      await route.continue();
    });
    await filter.getByRole("radio", { name: "7 d" }).click();
    await expect(progress.getByText("últimos 7 días", { exact: true })).toBeVisible();
    await expect(progress.getByText(portfolioName)).toBeVisible();
    await expect(progress.getByText(figures)).toHaveCount(0);
    await expect(progress.getByRole("progressbar")).toHaveCount(0);
    release();
    await expect(progress.getByText(/^10\.00%$/)).toBeVisible();
    await expect(progress.getByText(/9,000$/)).toBeVisible();
    await page.unroute(/recovery\.summary/);

    // --- An invalid range leaves only the name -------------------------------------------
    await filter.getByRole("radio", { name: "Personalizado" }).click();
    await page.getByLabel("Hasta").fill("2026-01-01");
    await page.getByLabel("Desde").fill("2026-01-02");
    await expect(progress.getByText(portfolioName)).toBeVisible();
    await expect(progress.getByText(figures)).toHaveCount(0);
  });

  test("progress: no principal shows — and the amount", async ({ page }) => {
    const { pay, portfolioName } = await setUp(page, "progreso-sin", [90_000, null]);
    await pay("PR-1", 9000);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^—$/)).toBeVisible();
    await expect(progress.getByText(/9,000$/)).toBeVisible();
    await expect(
      progress.getByText("Falta el capital pendiente de 1 cuenta activa", { exact: true })
    ).toBeVisible();
    await expect(progress.getByRole("progressbar")).toHaveCount(0);

    // The same gap is listed under Requiere atención, with a link to the cartera.
    const attention = page.getByRole("region", { name: "Requiere atención" });
    await expect(attention.getByText("1 cuenta sin capital pendiente")).toBeVisible();
    await attention.getByRole("link", { name: "Ver cartera" }).click();
    await expect(page.getByRole("heading", { name: portfolioName })).toBeVisible();
  });

  test("progress: nothing collected shows 0.00%", async ({ page }) => {
    await setUp(page, "progreso-cero", [90_000]);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^0\.00%$/)).toBeVisible();
    await expect(progress.getByText(/^\D*0$/)).toBeVisible();
    await expect(progress.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  test("progress: above 100%", async ({ page }) => {
    const { pay } = await setUp(page, "progreso-mas", [1000]);
    await pay("PR-1", 2500);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^250\.00%$/)).toBeVisible();
    await expect(progress.getByText(/2,500$/)).toBeVisible();
    const bar = progress.getByRole("progressbar");
    await expect(bar).toHaveAttribute("aria-valuenow", "100");
    const track = await bar.boundingBox();
    const fill = await bar.locator("div").boundingBox();
    expect(fill!.width).toBeCloseTo(track!.width, 0);
  });

  test("progress: partial days", async ({ page }) => {
    // The first daily total is today's, so yesterday is a day without a known total.
    const { pay, today } = await setUp(page, "progreso-dias", [100_000]);
    await pay("PR-1", 13_190);

    await page.getByRole("link", { name: "Panel" }).click();
    const filter = page.getByRole("radiogroup", { name: "Período" });
    await filter.getByRole("radio", { name: "Personalizado" }).click();
    const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    await page.getByLabel("Hasta").fill(today);
    await page.getByLabel("Desde").fill(yesterday);
    const progress = region(page);
    await expect(progress.getByText(/^13\.19%$/)).toBeVisible();
    await expect(progress.getByText(/13,190$/)).toBeVisible();
    await expect(progress.getByText("Calculado con 1 de 2 días", { exact: true })).toBeVisible();
  });
});
