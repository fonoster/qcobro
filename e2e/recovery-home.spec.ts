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

function row(externalId: string, fullName: string, missedInstallments: number, terms: number) {
  return {
    externalId,
    fullName,
    phone: "+525500000099",
    outstandingBalance: missedInstallments * terms,
    termsAmount: terms,
    missedInstallments
  };
}

/** The id the console gives a removal's payment: random, so no other removal can share it. */
const CONSOLE_PAYMENT_ID =
  /^console-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

interface AccountRow {
  id: string;
  externalId: string;
}

/** Calls a tRPC query with the console's own session, and returns its data. */
async function query<T>(page: Page, path: string, input: unknown): Promise<T> {
  const encoded = encodeURIComponent(JSON.stringify({ 0: input }));
  const res = await page.request.get(`/trpc/${path}?batch=1&input=${encoded}`, {
    headers: await authHeaders(page)
  });
  expect(res.ok(), `${path}: ${await res.text()}`).toBeTruthy();
  const data = (await res.json())[0].result.data;
  return (data.json ?? data) as T;
}

/** The id of one active account of the portfolio. */
async function accountId(page: Page, portfolioId: string, externalId: string): Promise<string> {
  const { items } = await query<{ items: AccountRow[] }>(page, "portfolios.listAccounts", {
    portfolioId,
    limit: 50,
    offset: 0
  });
  return items.find((a) => a.externalId === externalId)!.id;
}

/** Records a Voz IA gestión made now on an account. */
async function logGestion(page: Page, portfolioAccountId: string, outcome = {}): Promise<void> {
  const res = await page.request.post(`${API}/api/contact-logs`, {
    data: {
      portfolioAccountId,
      agentType: "VOICE_AI",
      contactedAt: new Date().toISOString(),
      delivery: "DELIVERED",
      path: "ENGAGED",
      channelData: { to: "+525500000099", providerRef: `call-${portfolioAccountId}` },
      ...outcome
    }
  });
  expect(res.ok(), await res.text()).toBeTruthy();
}

/** Today's date in the workspace's timezone, as the console computes it. */
async function today(page: Page): Promise<string> {
  const { timezone } = await query<{ timezone: string }>(page, "workspaceSettings.get", undefined);
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
}

/**
 * Recuperado on Inicio and Carteras adds up the payments the sync receives, by their date. A
 * gestión in the 7 days before a payment makes it count as "con gestión". Assumes the dev stack
 * is running (see playwright.config.ts).
 */
test.describe("Recuperado by period", () => {
  test("shows the empty state, then this month's payments with and without gestión", async ({
    page
  }) => {
    const stamp = Date.now();
    const portfolioName = `Cartera ${stamp}`;
    await signUpAndEnter(page, newOwner("recuperado"), `WS ${stamp}`);

    // --- Empty: no payments in the period ------------------------------------
    const card = page.getByRole("group", { name: "Recuperado" });
    const filter = page.getByRole("radiogroup", { name: "Período" });
    await expect(filter.getByRole("radio", { name: "Este mes" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    // The per-card period selects are gone: the page filter drives the KPIs.
    await expect(card.getByRole("combobox")).toHaveCount(0);
    await expect(card.getByText("—", { exact: true })).toBeVisible();
    await expect(card.getByText("Sin pagos en el período")).toBeVisible();
    await expect(card.getByText("acumulado")).toHaveCount(0);

    // --- Seed: two accounts, a gestión on one, then a payment of each -----------
    const portfolioId = await createPortfolio(page, portfolioName, `cli-${stamp}`);
    await mutate(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [row("REC-1", "Ana Gestión", 3, 2000), row("REC-2", "Luis Sin Gestión", 2, 1500)]
    });
    await logGestion(page, await accountId(page, portfolioId, "REC-1"));
    const date = await today(page);
    const pay = (payments: unknown[]) =>
      mutate(page, "portfolios.syncAccounts", {
        portfolioId,
        mode: "UPDATE_EXISTING",
        rows: [],
        payments
      });
    await pay([
      { paymentId: "PG-1", externalId: "REC-1", date, amount: 6000 },
      { paymentId: "PG-2", externalId: "REC-2", date, amount: 3000 }
    ]);

    // --- Inicio: this month's figure, and the line for payments without gestión
    await page.getByRole("link", { name: "Panel" }).click();
    await expect(card.getByText(/6,000/)).toBeVisible();
    await expect(card.getByText("1 pago con gestión", { exact: true })).toBeVisible();
    await expect(card.getByText(/^Sin gestión reciente: .*3,000 · 1 pago$/)).toBeVisible();

    const progress = page.getByRole("region", { name: "Progreso por cartera" });
    await expect(progress.getByText("este mes", { exact: true })).toBeVisible();
    // Both payments count here, with and without gestión; the accounts send no principal.
    await expect(progress.getByText(/^— · .*9,000$/)).toBeVisible();
    await expect(
      progress.getByText("Falta el capital pendiente de 2 cuentas activas", { exact: true })
    ).toBeVisible();

    // --- Hoy and 7 d: today's payments are in both windows -------------------
    for (const option of ["Hoy", "7 d"]) {
      await filter.getByRole("radio", { name: option }).click();
      await expect(card.getByText(/6,000/)).toBeVisible();
      await expect(card.getByText("1 pago con gestión", { exact: true })).toBeVisible();
      await expect(progress.getByText(/^— · .*9,000$/)).toBeVisible();
    }
    await expect(page.getByRole("group", { name: "Contacto · 7 d" })).toBeVisible();

    // --- Personalizado, last month: nothing was paid then --------------------
    // Days 1–20 of last month: always before today, whatever the workspace's timezone.
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const ym = lastMonth.toISOString().slice(0, 7);
    await filter.getByRole("radio", { name: "Personalizado" }).click();
    await page.getByLabel("Desde").fill(`${ym}-01`);
    await page.getByLabel("Hasta").fill(`${ym}-20`);
    await expect(card.getByText("—", { exact: true })).toBeVisible();
    await expect(card.getByText("Sin pagos en el período")).toBeVisible();
    await expect(card.getByText(/Sin gestión reciente/)).toHaveCount(0);
    await expect(progress.getByText(/^1 .* – 20 /)).toBeVisible();
    await expect(progress.getByText(/^— · \D*0$/)).toBeVisible();

    // --- Carteras: the current month's figure per portfolio ------------------
    await page.getByRole("link", { name: "Carteras" }).click();
    await expect(page.getByRole("columnheader", { name: "Recuperado · mes" })).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(portfolioName) })).toContainText("6,000");

    // --- Two payments of the same account count as two -----------------------
    await pay([{ paymentId: "PG-3", externalId: "REC-1", date, amount: 500 }]);
    await page.getByRole("link", { name: "Panel" }).click();
    await page.reload();
    await expect(card.getByText(/6,500/)).toBeVisible();
    await expect(card.getByText("2 pagos con gestión", { exact: true })).toBeVisible();
  });

  test("shows RD$ 0 with gestión when every payment came without gestión", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("recuperado-sin"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    const date = await today(page);
    await mutate(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [row("REC-3", "Rosa Sin Gestión", 2, 1250)],
      payments: [
        { paymentId: "PG-1", externalId: "REC-3", date, amount: 1250 },
        { paymentId: "PG-2", externalId: "REC-3", date, amount: 1250 }
      ]
    });

    await page.getByRole("link", { name: "Panel" }).click();
    const card = page.getByRole("group", { name: "Recuperado" });
    await expect(card.getByText(/^\D*0$/)).toBeVisible();
    await expect(card.getByText("0 pagos con gestión", { exact: true })).toBeVisible();
    await expect(card.getByText(/^Sin gestión reciente: .*2,500 · 2 pagos$/)).toBeVisible();
  });

  test("Recuperado adds only payments", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("solo-pagos"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    const sync = (input: object) =>
      mutate(page, "portfolios.syncAccounts", {
        portfolioId,
        mode: "UPDATE_EXISTING",
        rows: [],
        ...input
      });
    await sync({ rows: [row("SP-1", "Ana Baja", 3, 2000), row("SP-2", "Luis Sale", 2, 1500)] });
    await logGestion(page, await accountId(page, portfolioId, "SP-1"));
    await logGestion(page, await accountId(page, portfolioId, "SP-2"));

    // --- A lower balance, fewer installments, a last payment and an exit add no money ---
    const date = await today(page);
    await sync({
      rows: [
        { ...row("SP-1", "Ana Baja", 1, 2000), lastPaymentDate: date, lastPaymentAmount: 4000 }
      ],
      exits: [{ externalId: "SP-2", reason: "PAID_OFF", missedInstallments: 2, termsAmount: 1500 }]
    });
    await page.getByRole("link", { name: "Panel" }).click();
    const card = page.getByRole("group", { name: "Recuperado" });
    await expect(card.getByText("Sin pagos en el período")).toBeVisible();
    await expect(card.getByText("—", { exact: true })).toBeVisible();

    // --- The payment does ---------------------------------------------------------------
    await sync({ payments: [{ paymentId: "PG-1", externalId: "SP-1", date, amount: 1700 }] });
    await page.reload();
    await expect(card.getByText(/1,700/)).toBeVisible();
    await expect(card.getByText("1 pago con gestión", { exact: true })).toBeVisible();
  });

  test("removing a paid account records its payment", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("quitar"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    await mutate(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [row("QT-1", "Ana Paga", 3, 4200), row("QT-2", "Luis Castigado", 3, 4200)]
    });
    const promisedDate = new Date(Date.now() + 30 * 86_400_000).toISOString();
    await logGestion(page, await accountId(page, portfolioId, "QT-1"), {
      outcome: "PAYMENT_PROMISE",
      intentMetadata: { promisedAmount: 12600, promisedDate }
    });
    const date = await today(page);
    await page.reload();

    const remove = async (name: string, reason: RegExp) => {
      await page.locator("tr", { hasText: name }).getByRole("button", { name: "Acciones" }).click();
      await page.getByRole("button", { name: "Quitar de la cartera" }).click();
      const dialog = page.getByRole("dialog", { name: `¿Quitar a ${name}?` });
      await dialog.getByRole("radio", { name: reason }).check();
      const [request] = await Promise.all([
        page.waitForRequest((r) => r.url().includes("portfolios.syncAccounts")),
        dialog.getByRole("button", { name: "Quitar cuenta" }).click()
      ]);
      await expect(dialog).toBeHidden();
      return request.postDataJSON()["0"];
    };

    const paid = await remove("Ana Paga", /^Al día/);
    expect(paid).toEqual({
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [],
      exits: [{ externalId: "QT-1", reason: "CAUGHT_UP" }],
      payments: [
        {
          paymentId: expect.stringMatching(CONSOLE_PAYMENT_ID),
          externalId: "QT-1",
          date,
          amount: 12600
        }
      ]
    });
    expect(await remove("Luis Castigado", /^Castigada/)).toEqual({
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [],
      exits: [{ externalId: "QT-2", reason: "WRITTEN_OFF" }]
    });
    await expect(page.getByText("0 cuentas activas")).toBeVisible();

    const stored = await query<{ items: object[]; total: number }>(page, "recovery.list", {
      from: date,
      to: date,
      portfolioId
    });
    expect(stored.total).toBe(1);
    expect(stored.items[0]).toMatchObject({
      paymentId: paid.payments[0].paymentId,
      externalId: "QT-1",
      date,
      amount: 12600
    });

    await page.getByRole("link", { name: "Panel" }).click();
    const card = page.getByRole("group", { name: "Recuperado" });
    await expect(card.getByText(/12,600/)).toBeVisible();
    await expect(card.getByText("1 pago con gestión", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Promesas de pago" }).click();
    await expect(page.getByRole("row", { name: /Ana Paga/ }).getByText("Cumplida")).toBeVisible();
  });

  test("each paid removal keeps its own payment, also after a retry", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("quitar-dos"), `WS ${stamp}`);
    // Two clients can number a loan the same.
    const sendAccount = async (portfolioId: string, terms: number) => {
      await mutate(page, "portfolios.syncAccounts", {
        portfolioId,
        mode: "UPDATE_EXISTING",
        rows: [row("1001", "Ana Paga", 1, terms)]
      });
      await page.goto(`/portfolios/${portfolioId}`);
    };
    const first = await createPortfolio(page, `Cartera A ${stamp}`, `cli-a-${stamp}`);
    const second = await createPortfolio(page, `Cartera B ${stamp}`, `cli-b-${stamp}`);
    const date = await today(page);

    const dialog = page.getByRole("dialog", { name: "¿Quitar a Ana Paga?" });
    const open = async () => {
      await page
        .locator("tr", { hasText: "Ana Paga" })
        .getByRole("button", { name: "Acciones" })
        .click();
      await page.getByRole("button", { name: "Quitar de la cartera" }).click();
      await dialog.getByRole("radio", { name: /^Al día/ }).check();
    };
    /** Confirms the removal and returns the payment's id. */
    const confirm = async (): Promise<string> => {
      const [request] = await Promise.all([
        page.waitForRequest((r) => r.url().includes("portfolios.syncAccounts")),
        dialog.getByRole("button", { name: "Quitar cuenta" }).click()
      ]);
      return request.postDataJSON()["0"].payments[0].paymentId;
    };

    // --- The server stores the removal but its answer is lost, so the operator retries -----
    await sendAccount(first, 4200);
    await open();
    await page.route(
      /portfolios\.syncAccounts/,
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 }
    );
    const lost = await confirm();
    await expect(dialog.getByText("No se pudo quitar la cuenta")).toBeVisible();
    expect(await confirm()).toBe(lost);
    await expect(dialog).toBeHidden();

    // --- Imported and removed again the same day, then the same number in another portfolio -
    await sendAccount(first, 1500);
    await open();
    expect(await confirm()).not.toBe(lost);
    await expect(dialog).toBeHidden();
    await sendAccount(second, 900);
    await open();
    await confirm();
    await expect(dialog).toBeHidden();

    const stored = await query<{ items: { amount: number }[] }>(page, "recovery.list", {
      from: date,
      to: date
    });
    expect(stored.items.map((p) => p.amount).sort((a, b) => a - b)).toEqual([900, 1500, 4200]);
  });
});

/**
 * Progreso por cartera: what each portfolio collected in the period, with or without gestión, over
 * its average outstanding principal.
 */
test.describe("Progreso por cartera", () => {
  const region = (page: Page) => page.getByRole("region", { name: "Progreso por cartera" });
  /** Any figure or sentence of a row. The caption's lone "%" doesn't match. */
  const figures = /—|\d\s?%|capital pendiente de \d|Sin datos de capital/;

  /** A new workspace with one portfolio whose accounts owe the given principals. */
  async function setUp(page: Page, name: string, principals: (number | undefined)[]) {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner(name), `WS ${stamp}`);
    const portfolioName = `Cartera ${stamp}`;
    const portfolioId = await createPortfolio(page, portfolioName, `cli-${stamp}`);
    const sync = (input: object) =>
      mutate(page, "portfolios.syncAccounts", {
        portfolioId,
        mode: "UPDATE_EXISTING",
        rows: [],
        ...input
      });
    await sync({
      rows: principals.map((outstandingPrincipal, i) => ({
        ...row(`PR-${i + 1}`, `Cuenta ${i + 1}`, 3, 2000),
        outstandingPrincipal
      }))
    });
    const date = await today(page);
    const pay = (paymentId: string, amount: number) =>
      sync({ payments: [{ paymentId, externalId: "PR-1", date, amount }] });
    return { portfolioId, portfolioName, pay };
  }

  test("progress: rate over average principal", async ({ page }) => {
    const { portfolioId, portfolioName, pay } = await setUp(page, "progreso", [90_000]);
    // Whether a payment had a gestión is decided when it is stored, so this one has none.
    await pay("PG-1", 3000);
    await logGestion(page, await accountId(page, portfolioId, "PR-1"));
    await pay("PG-2", 6000);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^10\.00% · .*9,000$/)).toBeVisible();
    await expect(
      progress.getByText(
        "El % es lo cobrado en el período, con o sin gestión, sobre el capital pendiente promedio.",
        { exact: true }
      )
    ).toBeVisible();
    await expect(progress.getByRole("progressbar", { name: portfolioName })).toBeVisible();

    // --- While a period's figures load, the row is only its name -------------
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/recovery\.summary/, async (route) => {
      await held;
      await route.continue();
    });
    const filter = page.getByRole("radiogroup", { name: "Período" });
    await filter.getByRole("radio", { name: "Hoy" }).click();
    await expect(progress.getByText("hoy", { exact: true })).toBeVisible();
    await expect(progress.getByText(portfolioName)).toBeVisible();
    await expect(progress.getByText(figures)).toHaveCount(0);
    await expect(progress.getByRole("progressbar")).toHaveCount(0);
    release();
    await expect(progress.getByText(/^10\.00% · .*9,000$/)).toBeVisible();

    // --- A period before the first daily total has no principal to measure by -
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const ym = lastMonth.toISOString().slice(0, 7);
    await filter.getByRole("radio", { name: "Personalizado" }).click();
    await page.getByLabel("Desde").fill(`${ym}-01`);
    await page.getByLabel("Hasta").fill(`${ym}-20`);
    await expect(progress.getByText(/^— · \D*0$/)).toBeVisible();
    await expect(
      progress.getByText("Sin datos de capital pendiente en el período", { exact: true })
    ).toBeVisible();

    // --- An invalid range leaves only the name ------------------------------
    await page.getByLabel("Desde").fill(`${ym}-21`);
    await expect(progress.getByText(figures)).toHaveCount(0);
    await expect(progress.getByText(portfolioName)).toBeVisible();
  });

  test("progress: no principal shows — and the amount", async ({ page }) => {
    const { pay } = await setUp(page, "progreso-sin", [90_000, undefined]);
    await pay("PG-1", 9000);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^— · .*9,000$/)).toBeVisible();
    await expect(
      progress.getByText("Falta el capital pendiente de 1 cuenta activa", { exact: true })
    ).toBeVisible();
    await expect(progress.getByRole("progressbar")).toHaveCount(0);
  });

  test("progress: nothing collected shows 0.00%", async ({ page }) => {
    await setUp(page, "progreso-cero", [90_000]);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^0\.00% · \D*0$/)).toBeVisible();
    await expect(progress.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  test("progress: above 100%", async ({ page }) => {
    const { pay } = await setUp(page, "progreso-mas", [1000]);
    await pay("PG-1", 2500);

    await page.getByRole("link", { name: "Panel" }).click();
    const progress = region(page);
    await expect(progress.getByText(/^250\.00% · .*2,500$/)).toBeVisible();
    const bar = progress.getByRole("progressbar");
    const track = await bar.boundingBox();
    const fill = await bar.locator("div").boundingBox();
    expect(fill!.width).toBeCloseTo(track!.width, 0);
  });
});

interface SyncPayments {
  created: number;
  removed: number;
  unchanged: number;
  inOtherPortfolio: { portfolioId: string }[];
}

test.describe("payments in the sync", () => {
  const payment = { paymentId: "PG-1", externalId: "PAY-1", date: "2026-10-14", amount: 1500 };

  const load = (page: Page, portfolioId: string) =>
    mutate(page, "portfolios.syncAccounts", {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [row("PAY-1", "Ana Pagos", 2, 1500)]
    });

  async function pay(page: Page, portfolioId: string, amount: number): Promise<SyncPayments> {
    const input = {
      portfolioId,
      mode: "UPDATE_EXISTING",
      rows: [],
      payments: [{ ...payment, amount }]
    };
    const result = await mutate(page, "portfolios.syncAccounts", input);
    return (result as { payments: SyncPayments }).payments;
  }

  const recovered = (page: Page, portfolioId: string) =>
    query(page, "recovery.summary", { from: "2026-10-01", to: "2026-10-31", portfolioId });

  test("a resent payment is stored once", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("pagos"), `WS ${stamp}`);
    const portfolioId = await createPortfolio(page, `Cartera ${stamp}`, `cli-${stamp}`);
    await load(page, portfolioId);
    const before = await recovered(page, portfolioId);

    const atOnce = await Promise.all([1, 2, 3].map(() => pay(page, portfolioId, 1500)));
    expect(atOnce.map((p) => p.created).sort()).toEqual([0, 0, 1]);
    expect(await pay(page, portfolioId, 1500)).toMatchObject({ created: 0, unchanged: 1 });
    expect(await recovered(page, portfolioId)).toMatchObject({ withoutGestion: 1500 });

    expect(await pay(page, portfolioId, 0)).toMatchObject({ removed: 1 });
    expect(await recovered(page, portfolioId)).toEqual(before);
    expect(await pay(page, portfolioId, 0)).toMatchObject({ removed: 0, unchanged: 1 });
  });

  test("a payment sent to two portfolios at once is stored in one", async ({ page }) => {
    const stamp = Date.now();
    await signUpAndEnter(page, newOwner("pagos-dos"), `WS ${stamp}`);
    const x = await createPortfolio(page, `Cartera X ${stamp}`, `cli-x-${stamp}`);
    const y = await createPortfolio(page, `Cartera Y ${stamp}`, `cli-y-${stamp}`);
    await load(page, x);
    await load(page, y);

    const [inX, inY] = await Promise.all([pay(page, x, 1500), pay(page, y, 1500)]);
    expect(inX.created + inY.created).toBe(1);
    const [skipped, home] = inX.created === 1 ? [inY, x] : [inX, y];
    expect(skipped.inOtherPortfolio).toEqual([
      { paymentId: "PG-1", externalId: "PAY-1", portfolioId: home }
    ]);
  });
});
