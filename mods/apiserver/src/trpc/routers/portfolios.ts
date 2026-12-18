import { z } from "zod";
import {
  classifyExitsInputSchema,
  listAccountsInputSchema,
  listExitsInputSchema,
  createPortfolioSchema,
  updateAccountInputSchema,
  updatePortfolioSchema,
  deletePortfolioSchema,
  syncAccountsInputSchema,
  portfolioSyncInputSchema,
  contactStatsInputSchema
} from "@qcobro/common";
import { router, workspaceProcedure } from "../trpc.js";
import { createCreatePortfolio } from "../../functions/portfolios/createPortfolio.js";
import { createUpdatePortfolio } from "../../functions/portfolios/updatePortfolio.js";
import { createDeletePortfolio } from "../../functions/portfolios/deletePortfolio.js";
import { createSyncAccounts } from "../../functions/portfolios/syncAccounts.js";
import { createPortfolioSync } from "../../functions/portfolios/sync.js";
import { createContactStats } from "../../functions/portfolios/contactStats.js";
import { createListAccounts } from "../../functions/portfolios/listAccounts.js";
import { createUpdateAccount } from "../../functions/portfolios/updateAccount.js";
import { createListExits } from "../../functions/portfolios/listExits.js";
import { createClassifyExits } from "../../functions/portfolios/classifyExits.js";
import { asBadRequest, assertPortfolioInWorkspace } from "../portfolioScope.js";

export const portfoliosRouter = router({
  list: workspaceProcedure
    .input(z.object({ includeArchived: z.boolean().optional() }).optional())
    .query(({ input, ctx }) =>
      ctx.prisma.portfolio.findMany({
        where: {
          workspaceRef: ctx.workspace.accessKeyId,
          ...(input?.includeArchived ? {} : { archivedAt: null })
        },
        orderBy: { createdAt: "desc" }
      })
    ),

  get: workspaceProcedure.input(z.object({ id: z.string() })).query(({ input, ctx }) =>
    ctx.prisma.portfolio.findFirstOrThrow({
      where: { id: input.id, workspaceRef: ctx.workspace.accessKeyId }
    })
  ),

  // Windowed contact rate for the selected period (defaults to 7 days): accounts attempted
  // vs. accounts actually reached, plus total gestión volume for the same window. `input` is
  // optional so an existing caller that omits it (e.g. `useQuery()` with no args) keeps working
  // unchanged at the default period.
  contactStats: workspaceProcedure
    .input(contactStatsInputSchema.optional())
    .query(({ input, ctx }) =>
      createContactStats(ctx.prisma as never, ctx.workspace.accessKeyId)(input ?? {})
    ),

  create: workspaceProcedure
    .input(createPortfolioSchema)
    .mutation(({ input, ctx }) =>
      createCreatePortfolio(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  update: workspaceProcedure
    .input(updatePortfolioSchema)
    .mutation(({ input, ctx }) =>
      createUpdatePortfolio(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  delete: workspaceProcedure
    .input(deletePortfolioSchema)
    .mutation(({ input, ctx }) =>
      createDeletePortfolio(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  listAccounts: workspaceProcedure.input(listAccountsInputSchema).query(async ({ input, ctx }) => {
    await assertPortfolioInWorkspace(ctx.prisma, input.portfolioId, ctx.workspace.accessKeyId);
    return createListAccounts(ctx.prisma)(input);
  }),

  // Corrects one account's name, phone or email by hand; the sync keeps the correction until
  // the client's file brings a new value.
  updateAccount: workspaceProcedure
    .input(updateAccountInputSchema)
    .mutation(async ({ input, ctx }) => {
      await assertPortfolioInWorkspace(ctx.prisma, input.portfolioId, ctx.workspace.accessKeyId);
      return asBadRequest(() => createUpdateAccount(ctx.prisma as never)(input));
    }),

  syncAccounts: workspaceProcedure
    .input(syncAccountsInputSchema)
    .mutation(async ({ input, ctx }) => {
      await assertPortfolioInWorkspace(ctx.prisma, input.portfolioId, ctx.workspace.accessKeyId);
      return asBadRequest(() =>
        createSyncAccounts(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
      );
    }),

  // Describes the whole portfolio, one entry per account with its status. A bad entry is
  // rejected on its own; the call fails only on its shape or a file that is clearly wrong.
  sync: workspaceProcedure.input(portfolioSyncInputSchema).mutation(async ({ input, ctx }) => {
    await assertPortfolioInWorkspace(ctx.prisma, input.portfolioId, ctx.workspace.accessKeyId);
    return asBadRequest(() =>
      createPortfolioSync(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    );
  }),

  // Accounts that left the portfolio and haven't come back, newest first.
  listExits: workspaceProcedure.input(listExitsInputSchema).query(async ({ input, ctx }) => {
    await assertPortfolioInWorkspace(ctx.prisma, input.portfolioId, ctx.workspace.accessKeyId);
    return createListExits(ctx.prisma as never, ctx.workspace.accessKeyId)(input);
  }),

  // Gives exits that left without a reason (UNKNOWN) their reason. All or nothing.
  classifyExits: workspaceProcedure
    .input(classifyExitsInputSchema)
    .mutation(async ({ input, ctx }) => {
      await assertPortfolioInWorkspace(ctx.prisma, input.portfolioId, ctx.workspace.accessKeyId);
      return asBadRequest(() => createClassifyExits(ctx.prisma as never)(input));
    })
});
