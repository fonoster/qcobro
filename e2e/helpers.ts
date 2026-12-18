import { expect, type Page } from "@playwright/test";

export const MAILPIT = "http://mailpit:8025";

export interface Credentials {
  name: string;
  email: string;
  password: string;
}

/** Unique-per-run credentials so parallel/repeat runs never collide. */
export function newOwner(tag = "owner"): Credentials {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
  return { name: "QA Owner", email: `${tag}+${unique}@qcobro.com`, password: "test1234" };
}

interface MailpitMessage {
  ID: string;
  Subject: string;
  To?: { Address: string }[];
}

async function listMessages(): Promise<MailpitMessage[]> {
  const res = await fetch(`${MAILPIT}/api/v1/messages`);
  if (!res.ok) return [];
  const data = (await res.json()) as { messages?: MailpitMessage[] };
  return data.messages ?? [];
}

function messagesTo(messages: MailpitMessage[], to: string) {
  return messages.filter((m) => (m.To ?? []).some((t) => t.Address === to));
}

/** Poll Mailpit until at least `count` messages are addressed to `to`. */
export async function waitForMail(to: string, count = 1, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const matching = messagesTo(await listMessages(), to);
    if (matching.length >= count) return matching[0];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Expected ${count} email(s) to ${to} within ${timeoutMs}ms`);
}

/** Sign up a new account. Leaves the page on the contact-verification screen. */
export async function signUp(page: Page, creds: Credentials) {
  await page.goto("/signup");
  await page.getByLabel("Nombre completo").fill(creds.name);
  await page.getByPlaceholder("tú@empresa.com").fill(creds.email);
  await page.getByLabel("Contraseña (mín. 8 caracteres)").fill(creds.password);
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/verify-contact/);
}

/** Skip contact verification → routes to the workspaces list. */
export async function skipVerification(page: Page) {
  await page.getByRole("button", { name: "Omitir por ahora" }).click();
  await expect(page).toHaveURL(/\/workspaces/);
}

/** Fill and submit the create-workspace dialog (the hub's "Crear espacio" shares its name). */
export async function submitCreateWorkspace(page: Page, name: string) {
  const dialog = page.getByRole("dialog", { name: "Crear espacio de trabajo" });
  await dialog.getByLabel("Nombre del espacio").fill(name);
  await dialog.getByRole("button", { name: "Crear espacio", exact: true }).click();
}

/** Create the first workspace from the empty workspaces screen → dashboard. */
export async function createFirstWorkspace(page: Page, name: string) {
  await page.getByRole("button", { name: "Crear espacio de trabajo" }).click();
  await submitCreateWorkspace(page, name);
  // Port-agnostic: Vite falls back to :5174/:5175 when another checkout already holds :5173,
  // and pinning the port here fails the whole suite before it asserts anything real.
  await expect(page).toHaveURL(/localhost:\d+\/$/);
}

/** Sign up, skip verification, and create a first workspace → dashboard. */
export async function signUpAndEnter(page: Page, creds: Credentials, workspaceName: string) {
  await signUp(page, creds);
  await skipVerification(page);
  await createFirstWorkspace(page, workspaceName);
}

/** Open the user menu and navigate to one of its entries. */
export async function openUserMenu(page: Page, entry: string) {
  await page.getByRole("button", { name: "Menú de usuario" }).click();
  await page
    .getByRole("dialog", { name: "Menú de usuario" })
    .getByRole("button", { name: entry })
    .click();
}

/** Open a page from the sidebar navigation by its item's name. */
export async function openNav(page: Page, item: string) {
  await page.getByRole("navigation").getByRole("link", { name: item, exact: true }).click();
}

/** Invite a member from the Members page (assumes already on it). */
export async function inviteMember(page: Page, name: string, email: string) {
  await page.getByRole("button", { name: "Invitar miembro" }).click();
  const dialog = page.getByRole("dialog", { name: "Invitar miembro" });
  await dialog.getByLabel("Nombre", { exact: true }).fill(name);
  await dialog.getByLabel("Correo electrónico").fill(email);
  await dialog.getByRole("button", { name: "Enviar invitación" }).click();
  await expect(page.getByText(email)).toBeVisible();
}

/**
 * Open "Nuevo agente" and pick its channel in the channel dialog ("Voz IA", "Voz pregrabada",
 * "SMS", "WhatsApp" or "Correo"), leaving the page on that channel's create form.
 */
export async function startNewAgent(page: Page, channel: string) {
  // The header CTA (an empty list repeats it in its empty state).
  await page
    .getByRole("button", { name: /Nuevo agente/ })
    .first()
    .click();
  const picker = page.getByRole("dialog", { name: "Nuevo agente" });
  await picker.getByRole("radio", { name: new RegExp(`^${channel}\\b`) }).check();
  await picker.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("dialog", { name: `Nuevo agente · ${channel}` })).toBeVisible();
}

/** The session's tRPC headers, read from the console's own storage. */
export async function authHeaders(page: Page): Promise<Record<string, string>> {
  const auth = await page.evaluate(() => ({
    token: localStorage.getItem("accessToken"),
    workspace: localStorage.getItem("workspace")
  }));
  return { Authorization: `Bearer ${auth.token}`, "x-workspace": auth.workspace ?? "" };
}

/** Posts one tRPC mutation the way the console's batch link does, and returns the response. */
export async function postMutation(page: Page, path: string, input: unknown) {
  return page.request.post(`/trpc/${path}?batch=1`, {
    headers: await authHeaders(page),
    data: { 0: input },
    timeout: 90_000
  });
}

/** Creates a portfolio from the Carteras page and returns its id. */
export async function createPortfolio(page: Page, name: string, clientId: string): Promise<string> {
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

/**
 * Imports a CSV from the open "Importar cuentas" dialog: picks the file and what happens to the
 * accounts not in it, reviews, imports and closes the result.
 */
export async function importCsv(
  page: Page,
  file: string | { name: string; mimeType: string; buffer: Buffer },
  missing: "Salen de la cartera" | "Siguen en la cartera" = "Siguen en la cartera"
) {
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByRole("radio", { name: new RegExp(`^${missing}`) }).check();
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Revisar importación" })).toBeVisible();
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(page.getByText("Importación completada")).toBeVisible();
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
}
