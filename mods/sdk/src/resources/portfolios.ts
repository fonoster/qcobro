import type { CreateTRPCClient } from "@trpc/client";
import type { AppRouter } from "@qcobro/apiserver";
import {
  createPortfolioSchema,
  updatePortfolioSchema,
  deletePortfolioSchema,
  syncAccountsInputSchema,
  portfolioSyncInputSchema,
  listAccountsInputSchema,
  updateAccountInputSchema,
  listExitsInputSchema,
  classifyExitsInputSchema
} from "@qcobro/common";
import { listPortfoliosSchema, getPortfolioSchema } from "../schemas.js";
import { parse } from "../validate.js";

type RouterClient = CreateTRPCClient<AppRouter>;
type Portfolios = RouterClient["portfolios"];

/** Input accepted by each portfolios method, derived from the server router. */
type ListInput = Parameters<Portfolios["list"]["query"]>[0];
type GetInput = Parameters<Portfolios["get"]["query"]>[0];
type CreateInput = Parameters<Portfolios["create"]["mutate"]>[0];
type UpdateInput = Parameters<Portfolios["update"]["mutate"]>[0];
type DeleteInput = Parameters<Portfolios["delete"]["mutate"]>[0];
type ListAccountsInput = Parameters<Portfolios["listAccounts"]["query"]>[0];
type UpdateAccountInput = Parameters<Portfolios["updateAccount"]["mutate"]>[0];
type SyncAccountsInput = Parameters<Portfolios["syncAccounts"]["mutate"]>[0];
type PortfolioSyncInput = Parameters<Portfolios["sync"]["mutate"]>[0];
type ListExitsInput = Parameters<Portfolios["listExits"]["query"]>[0];
type ClassifyExitsInput = Parameters<Portfolios["classifyExits"]["mutate"]>[0];

/**
 * Portfolio operations.
 *
 * All methods are workspace-scoped: the {@link Client} must be authenticated and
 * have an active workspace selected. Inputs are validated client-side against the
 * shared `@qcobro/common` schemas before any request is sent — invalid input
 * throws a {@link ValidationError} and never reaches the network.
 *
 * The exception is {@link PortfoliosResource.sync}, which checks only the call's shape and lets
 * the server judge each entry. A validation failure on the server is thrown as the same
 * {@link ValidationError}.
 *
 * Obtain an instance via `client.portfolios`; do not construct it directly.
 */
/** Runs a request, transparently refreshing + replaying once on `UNAUTHORIZED`. */
type RequestRunner = <T>(fn: () => Promise<T>) => Promise<T>;

export class PortfoliosResource {
  readonly #trpc: RouterClient;
  readonly #request: RequestRunner;

  /** @internal */
  constructor(trpc: RouterClient, request: RequestRunner) {
    this.#trpc = trpc;
    this.#request = request;
  }

  /** List the active workspace's portfolios. Pass `includeArchived` to include archived ones. */
  async list(input?: ListInput) {
    const parsed = parse(listPortfoliosSchema, input) as ListInput;
    return this.#request(() => this.#trpc.portfolios.list.query(parsed));
  }

  /** Get a single portfolio by id within the active workspace. */
  async get(input: GetInput) {
    const parsed = parse(getPortfolioSchema, input) as GetInput;
    return this.#request(() => this.#trpc.portfolios.get.query(parsed));
  }

  /** Create a portfolio in the active workspace. */
  async create(input: CreateInput) {
    const parsed = parse(createPortfolioSchema, input) as CreateInput;
    return this.#request(() => this.#trpc.portfolios.create.mutate(parsed));
  }

  /** Update a portfolio. Set `archived: true` to archive it, `false` to restore it. */
  async update(input: UpdateInput) {
    const parsed = parse(updatePortfolioSchema, input) as UpdateInput;
    return this.#request(() => this.#trpc.portfolios.update.mutate(parsed));
  }

  /** Delete a portfolio in the active workspace. */
  async delete(input: DeleteInput) {
    const parsed = parse(deletePortfolioSchema, input) as DeleteInput;
    return this.#request(() => this.#trpc.portfolios.delete.mutate(parsed));
  }

  /**
   * List a page of a portfolio's accounts, with the total count. `status` defaults to
   * `IN_PORTFOLIO`; any other status lists the accounts that left with it. `search` matches text
   * in the name, `externalId` or phone.
   */
  async listAccounts(input: ListAccountsInput) {
    const parsed = parse(listAccountsInputSchema, input) as ListAccountsInput;
    return this.#request(() => this.#trpc.portfolios.listAccounts.query(parsed));
  }

  /**
   * Correct one account's `fullName`, `phone` or `email` by hand. An omitted field is unchanged
   * and `null` clears `phone` or `email`; `fullName` can't be cleared. The sync keeps the
   * correction until the lender's file sends a new value.
   */
  async updateAccount(input: UpdateAccountInput) {
    const parsed = parse(updateAccountInputSchema, input) as UpdateAccountInput;
    return this.#request(() => this.#trpc.portfolios.updateAccount.mutate(parsed));
  }

  /**
   * Describe a whole portfolio: one entry per account, each with its `status`. `IN_PORTFOLIO`
   * replaces the account in full; a leaving status (`CAUGHT_UP`, `PAID_OFF`, `WRITTEN_OFF`,
   * `OTHER`) takes it out. `missingAccounts` says what happens to the accounts not sent: `REMOVE`
   * takes them out as `UNKNOWN`, `KEEP` leaves them as they are.
   *
   * Only the call's shape is checked before sending: a missing or unknown key throws a
   * {@link ValidationError} and nothing is sent. Entry values are judged by the server one entry
   * at a time; a bad one comes back in the result's `rejected` and the rest is saved. The call
   * travels on a request of its own, never batched with another.
   */
  async sync(input: PortfolioSyncInput) {
    const parsed = parse(portfolioSyncInputSchema, input) as PortfolioSyncInput;
    return this.#request(() => this.#trpc.portfolios.sync.mutate(parsed));
  }

  /**
   * Synchronize a batch of account rows into a portfolio.
   *
   * `mode` controls the merge strategy: `APPEND_ONLY` adds new rows,
   * `UPDATE_EXISTING` updates rows that already exist, `REPLACE` replaces the set.
   * Pass `exits` to record accounts that left the portfolio, each with an `externalId` and a
   * `reason`. An exit records no money: Recuperado comes only from the payments the client sends.
   *
   * The request body is limited to 10 MB of JSON; larger batches fail with HTTP 413. A sync
   * must finish within 60 s or it fails and writes nothing. Split large portfolios into
   * `UPDATE_EXISTING` batches with explicit `exits`; a partial `REPLACE` archives the accounts
   * it omits.
   */
  async syncAccounts(input: SyncAccountsInput) {
    const parsed = parse(syncAccountsInputSchema, input) as SyncAccountsInput;
    return this.#request(() => this.#trpc.portfolios.syncAccounts.mutate(parsed));
  }

  /**
   * List a page of the accounts that left a portfolio and have not come back, with the total
   * count. Pass `reason` to filter, e.g. `UNKNOWN` for the exits still to classify.
   */
  async listExits(input: ListExitsInput) {
    const parsed = parse(listExitsInputSchema, input) as ListExitsInput;
    return this.#request(() => this.#trpc.portfolios.listExits.query(parsed));
  }

  /**
   * Assign a reason to exits recorded as `UNKNOWN`. `CAUGHT_UP` and `PAID_OFF` turn the
   * promises the exit expired MET; no reason records money.
   */
  async classifyExits(input: ClassifyExitsInput) {
    const parsed = parse(classifyExitsInputSchema, input) as ClassifyExitsInput;
    return this.#request(() => this.#trpc.portfolios.classifyExits.mutate(parsed));
  }
}
