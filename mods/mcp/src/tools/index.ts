import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Client } from "@qcobro/sdk";
import { listPortfoliosSchema, getPortfolioSchema, listAccountsSchema } from "@qcobro/sdk";
import {
  createPortfolioSchema,
  updatePortfolioSchema,
  deletePortfolioSchema,
  syncAccountsInputSchema,
  listExitsInputSchema,
  classifyExitsInputSchema,
  recoverySummaryInputSchema,
  recoveryBreakdownInputSchema,
  recoveryListInputSchema,
  updateAccountInputSchema
} from "@qcobro/common";
import { createPortfoliosList } from "./portfoliosList.js";
import { createPortfoliosGet } from "./portfoliosGet.js";
import { createPortfoliosCreate } from "./portfoliosCreate.js";
import { createPortfoliosUpdate } from "./portfoliosUpdate.js";
import { createPortfoliosDelete } from "./portfoliosDelete.js";
import { createPortfoliosListAccounts } from "./portfoliosListAccounts.js";
import { createPortfoliosSyncAccounts } from "./portfoliosSyncAccounts.js";
import { createPortfoliosSync, portfoliosSyncToolSchema } from "./portfoliosSync.js";
import { createPortfoliosUpdateAccount } from "./portfoliosUpdateAccount.js";
import { createPortfoliosListExits } from "./portfoliosListExits.js";
import { createPortfoliosClassifyExits } from "./portfoliosClassifyExits.js";
import { createRecoverySummary } from "./recoverySummary.js";
import { createRecoveryBreakdown } from "./recoveryBreakdown.js";
import { createRecoveryList } from "./recoveryList.js";

/** Registers the portfolios and recovery tool surface with the MCP server. */
export function registerTools(server: McpServer, client: Client): void {
  server.tool(
    "portfolios_list",
    "Lists the active workspace's portfolios. Pass includeArchived to include archived ones.",
    listPortfoliosSchema.unwrap().shape,
    createPortfoliosList(client)
  );

  server.tool(
    "portfolios_get",
    "Gets a single portfolio by id within the active workspace.",
    getPortfolioSchema.shape,
    createPortfoliosGet(client)
  );

  server.tool(
    "portfolios_create",
    "Creates a portfolio in the active workspace.",
    createPortfolioSchema.shape,
    createPortfoliosCreate(client)
  );

  server.tool(
    "portfolios_update",
    "Updates a portfolio. Set archived: true to archive it, false to restore it.",
    updatePortfolioSchema.shape,
    createPortfoliosUpdate(client)
  );

  server.tool(
    "portfolios_delete",
    "Deletes a portfolio in the active workspace.",
    deletePortfolioSchema.shape,
    createPortfoliosDelete(client)
  );

  server.tool(
    "portfolios_list_accounts",
    "Lists a page of a portfolio's accounts, with the total count. status defaults to IN_PORTFOLIO; any other status (CAUGHT_UP, PAID_OFF, WRITTEN_OFF, OTHER, UNKNOWN) lists the accounts that left with it. search matches text in the name, externalId or phone.",
    listAccountsSchema.shape,
    createPortfoliosListAccounts(client)
  );

  server.tool(
    "portfolios_update_account",
    "Corrects one account's fullName, phone or email by hand, without changing anything else. An omitted field is unchanged; null clears phone or email.",
    updateAccountInputSchema.shape,
    createPortfoliosUpdateAccount(client)
  );

  server.registerTool(
    "portfolios_sync",
    {
      description:
        "Sends accounts of a portfolio, one entry per account with its status. IN_PORTFOLIO puts the account in the portfolio and replaces the whole account: every field left out is stored empty, so send fullName, outstandingBalance, outstandingPrincipal and every value you have. To change only contact data, use portfolios_update_account instead. CAUGHT_UP, PAID_OFF, WRITTEN_OFF and OTHER take the account out. Accounts not sent are left as they are. Pass recentPayments, the payments of the last 30 days, in every call: each is stored only when the day it was paid falls while the account was in this portfolio, and the rest are counted as ignored; resending one doesn't duplicate it, and voided: true cancels it. Pass dryRun: true to check and count without saving. Entries with a bad value come back in rejected; the rest is saved.",
      inputSchema: portfoliosSyncToolSchema
    },
    createPortfoliosSync(client)
  );

  server.tool(
    "portfolios_sync_accounts",
    "Synchronizes a batch of account rows into a portfolio (APPEND_ONLY, UPDATE_EXISTING, or REPLACE mode). Pass exits to record accounts that left, each with an externalId and a reason. An exit records no money.",
    syncAccountsInputSchema.shape,
    createPortfoliosSyncAccounts(client)
  );

  server.tool(
    "portfolios_list_exits",
    "Lists the accounts that left a portfolio and have not come back, optionally filtered by reason.",
    listExitsInputSchema.shape,
    createPortfoliosListExits(client)
  );

  server.tool(
    "portfolios_classify_exits",
    "Assigns a reason (externalId and reason) to exits recorded as UNKNOWN. CAUGHT_UP or PAID_OFF turn the promises the exit expired MET; no reason records money.",
    classifyExitsInputSchema.shape,
    createPortfoliosClassifyExits(client)
  );

  server.tool(
    "recovery_summary",
    "Gets Recuperado for a period (from/to, YYYY-MM-DD, inclusive): the payments the client sent in recentPayments dated in it, con gestión and without, optionally for one portfolio. With portfolioId, also its average assigned principal and how many active accounts have no outstandingPrincipal.",
    recoverySummaryInputSchema.shape,
    createRecoverySummary(client)
  );

  server.tool(
    "recovery_breakdown",
    "Breaks down the payments con gestión in a period by the CAMPAIGN, CHANNEL, OUTCOME or DAYS_SINCE_TOUCH of the gestión behind each. Every dimension adds up to recovered.",
    recoveryBreakdownInputSchema.shape,
    createRecoveryBreakdown(client)
  );

  server.tool(
    "recovery_list",
    "Lists the payments dated in a period, newest first, each with whether it counted and the gestiones behind it.",
    recoveryListInputSchema.shape,
    createRecoveryList(client)
  );
}
