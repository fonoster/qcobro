import { z } from "zod";
import { on } from "node:events";
import { TRPCError } from "@trpc/server";
import {
  agentTypeSchema,
  campaignStatusSchema,
  deliverySchema,
  outcomeSchema,
  createCampaignSchema,
  updateCampaignSchema,
  updateCampaignStatusSchema,
  deleteCampaignSchema,
  createContactLogSchema,
  updatePaymentPromiseSchema,
  followUpPaymentPromiseSchema,
  generateInsightInputSchema,
  readLoanColumns
} from "@qcobro/common";
import { router, workspaceProcedure } from "../trpc.js";
import { resolveGestionRecordingPath } from "../../functions/voice/resolveGestionRecordingPath.js";
import { createCreateCampaign } from "../../functions/campaigns/createCampaign.js";
import { createUpdateCampaign } from "../../functions/campaigns/updateCampaign.js";
import { createUpdateCampaignStatus } from "../../functions/campaigns/updateCampaignStatus.js";
import { createDeleteCampaign } from "../../functions/campaigns/deleteCampaign.js";
import { createCreateContactLog } from "../../functions/campaigns/createContactLog.js";
import { createResolvePaymentPromise } from "../../functions/campaigns/resolvePaymentPromise.js";
import { createFollowUpPaymentPromise } from "../../functions/campaigns/followUpPaymentPromise.js";
import { createGenerateGestionInsight } from "../../functions/voice/generateGestionInsight.js";
import {
  contactLogEvents,
  CONTACT_LOG_CHANGED,
  emitContactLogChanged,
  type ContactLogChangeEvent
} from "../../services/contactLogEvents.js";

/** Gestión (contact-log) procedures scoped to the active workspace. */
const contactLogRouter = router({
  list: workspaceProcedure
    .input(
      z.object({
        delivery: deliverySchema.optional(),
        outcome: outcomeSchema.optional(),
        agentType: agentTypeSchema.optional(),
        portfolioId: z.string().optional(),
        campaignId: z.string().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        limit: z.number().int().min(1).max(200).default(50),
        offset: z.number().int().min(0).default(0)
      })
    )
    .query(async ({ input, ctx }) => {
      const where = {
        portfolioAccount: {
          portfolioId: input.portfolioId,
          portfolio: { workspaceRef: ctx.workspace.accessKeyId }
        },
        delivery: input.delivery,
        outcome: input.outcome,
        agentType: input.agentType,
        campaignId: input.campaignId,
        ...(input.from || input.to
          ? {
              contactedAt: {
                ...(input.from ? { gte: new Date(input.from) } : {}),
                ...(input.to ? { lte: new Date(input.to) } : {})
              }
            }
          : {})
      };
      const [items, total] = await ctx.prisma.$transaction([
        ctx.prisma.accountContactLog.findMany({
          where,
          orderBy: { contactedAt: "desc" },
          take: input.limit,
          skip: input.offset,
          include: {
            portfolioAccount: { select: { fullName: true, externalId: true, portfolioId: true } },
            campaign: { select: { name: true } }
          }
        }),
        ctx.prisma.accountContactLog.count({ where })
      ]);
      return { items, total };
    }),

  get: workspaceProcedure.input(z.object({ id: z.string() })).query(async ({ input, ctx }) => {
    const gestion = await ctx.prisma.accountContactLog.findFirstOrThrow({
      where: {
        id: input.id,
        portfolioAccount: { portfolio: { workspaceRef: ctx.workspace.accessKeyId } }
      },
      include: {
        portfolioAccount: { omit: { contactCorrections: true } },
        campaign: { select: { name: true, agentTemplateId: true } },
        paymentPromises: { orderBy: { dueDate: "asc" } }
      }
    });

    // Recordings live in Fonoster's call records; the console plays them through
    // `GET /api/gestiones/:id/recording`, offered only when the record has one.
    const recordingUrl = await resolveGestionRecordingPath(gestion, ctx.callRecords);

    return {
      ...gestion,
      portfolioAccount: readLoanColumns(gestion.portfolioAccount),
      recordingUrl
    };
  }),

  // Only with ids of the caller's workspace: the account, and the campaign, agent template and
  // payment promise when given. Another workspace's id answers NOT_FOUND, the same as one that
  // doesn't exist.
  create: workspaceProcedure.input(createContactLogSchema).mutation(async ({ input, ctx }) => {
    const workspaceRef = ctx.workspace.accessKeyId;
    const select = { id: true } as const;
    const none = Promise.resolve({ id: "" });
    const [account, campaign, template, promise] = await Promise.all([
      ctx.prisma.portfolioAccount.findFirst({
        where: { id: input.portfolioAccountId, portfolio: { workspaceRef } },
        select
      }),
      input.campaignId
        ? ctx.prisma.campaign.findFirst({ where: { id: input.campaignId, workspaceRef }, select })
        : none,
      input.agentTemplateId
        ? ctx.prisma.agentTemplate.findFirst({
            where: { id: input.agentTemplateId, workspaceRef },
            select
          })
        : none,
      input.paymentPromiseId
        ? ctx.prisma.paymentPromise.findFirst({
            where: {
              id: input.paymentPromiseId,
              portfolioAccount: { portfolio: { workspaceRef } }
            },
            select
          })
        : none
    ]);
    const missing = [
      [account, `Account ${input.portfolioAccountId}`],
      [campaign, `Campaign ${input.campaignId}`],
      [template, `Agent template ${input.agentTemplateId}`],
      [promise, `Payment promise ${input.paymentPromiseId}`]
    ].find(([found]) => !found);
    if (missing) {
      throw new TRPCError({ code: "NOT_FOUND", message: `${missing[1]} not found` });
    }
    return createCreateContactLog(ctx.prisma as never, ctx.timezone)(input);
  }),

  // Generate (and persist) the AI analysis for a gestión from its transcript. The
  // gestión is workspace-scoped first; generation no-ops when insights are disabled,
  // the gestión has no transcript, or it was already analyzed.
  generateInsight: workspaceProcedure
    .input(generateInsightInputSchema)
    .mutation(async ({ input, ctx }) => {
      await ctx.prisma.accountContactLog.findFirstOrThrow({
        where: {
          id: input.id,
          portfolioAccount: { portfolio: { workspaceRef: ctx.workspace.accessKeyId } }
        }
      });
      return createGenerateGestionInsight({
        prisma: ctx.prisma as never,
        generator: ctx.insightGenerator
      })(input);
    }),

  // Realtime-streaming capability: streams a change signal — `{ id }`, never row data —
  // whenever a gestión (or a payment promise linked to one) in the caller's active
  // workspace is created or updated. Unfiltered (no `id`) for the Gestiones list; scoped to
  // one gestión (ownership-checked up front, same as `get`) for the Gestión detail view.
  // Clients react by invalidating/refetching `list`/`get` — this procedure never pushes data.
  onChange: workspaceProcedure
    .input(z.object({ id: z.string().optional() }))
    .subscription(async function* ({ ctx, input, signal }) {
      if (input.id) {
        await ctx.prisma.accountContactLog.findFirstOrThrow({
          where: {
            id: input.id,
            portfolioAccount: { portfolio: { workspaceRef: ctx.workspace.accessKeyId } }
          },
          select: { id: true }
        });
      }
      for await (const [event] of on(contactLogEvents, CONTACT_LOG_CHANGED, { signal })) {
        const change = event as ContactLogChangeEvent;
        if (change.workspaceRef !== ctx.workspace.accessKeyId) continue;
        if (input.id && change.id !== input.id) continue;
        yield { id: change.id };
      }
    })
});

/** Payment-promise (worklist) procedures scoped to the active workspace. */
const paymentPromiseRouter = router({
  list: workspaceProcedure
    .input(
      z
        .object({
          status: z.enum(["PENDING", "MET", "EXPIRED", "CANCELLED"]).optional(),
          portfolioId: z.string().optional()
        })
        .optional()
    )
    .query(({ input, ctx }) =>
      ctx.prisma.paymentPromise.findMany({
        where: {
          status: input?.status,
          portfolioAccount: {
            portfolioId: input?.portfolioId,
            portfolio: { workspaceRef: ctx.workspace.accessKeyId }
          }
        },
        orderBy: { dueDate: "asc" },
        include: {
          portfolioAccount: { select: { fullName: true, externalId: true, portfolioId: true } },
          contactLog: { select: { agentType: true } }
        }
      })
    ),

  // Operator resolution: CANCELLED only. A promise becomes MET only through a sync.
  resolve: workspaceProcedure.input(updatePaymentPromiseSchema).mutation(async ({ input, ctx }) => {
    // Workspace-scope the target before mutating.
    await ctx.prisma.paymentPromise.findFirstOrThrow({
      where: {
        id: input.id,
        portfolioAccount: { portfolio: { workspaceRef: ctx.workspace.accessKeyId } }
      }
    });
    const promise = await createResolvePaymentPromise(ctx.prisma as never)(input);
    // The extension's signal fires inside the still-open transaction, so a subscriber's
    // refetch can read the pre-resolve row. Signal again now that the transaction committed.
    emitContactLogChanged({ id: promise.contactLogId, workspaceRef: ctx.workspace.accessKeyId });
    return promise;
  }),

  // Follow up via ad-hoc agent dispatch (no campaign attached).
  followUp: workspaceProcedure
    .input(followUpPaymentPromiseSchema)
    .mutation(({ input, ctx }) =>
      createFollowUpPaymentPromise(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    )
});

export const campaignsRouter = router({
  list: workspaceProcedure
    .input(z.object({ status: campaignStatusSchema.optional() }).optional())
    .query(({ input, ctx }) =>
      ctx.prisma.campaign.findMany({
        where: {
          workspaceRef: ctx.workspace.accessKeyId,
          status: input?.status ?? { notIn: ["ARCHIVED"] }
        },
        orderBy: { createdAt: "desc" },
        include: { agentTemplate: { select: { name: true, type: true } } }
      })
    ),

  get: workspaceProcedure.input(z.object({ id: z.string() })).query(({ input, ctx }) =>
    ctx.prisma.campaign.findFirstOrThrow({
      where: { id: input.id, workspaceRef: ctx.workspace.accessKeyId },
      include: {
        agentTemplate: true,
        triggers: true,
        portfolios: { include: { portfolio: { select: { id: true, name: true } } } },
        contactLogs: {
          orderBy: { contactedAt: "desc" },
          take: 50,
          include: { portfolioAccount: { select: { fullName: true } } }
        }
      }
    })
  ),

  create: workspaceProcedure
    .input(createCampaignSchema)
    .mutation(({ input, ctx }) =>
      createCreateCampaign(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  update: workspaceProcedure
    .input(updateCampaignSchema)
    .mutation(({ input, ctx }) =>
      createUpdateCampaign(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  updateStatus: workspaceProcedure
    .input(updateCampaignStatusSchema)
    .mutation(({ input, ctx }) =>
      createUpdateCampaignStatus(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  delete: workspaceProcedure
    .input(deleteCampaignSchema)
    .mutation(({ input, ctx }) =>
      createDeleteCampaign(ctx.prisma as never, ctx.workspace.accessKeyId)(input)
    ),

  contactLog: contactLogRouter,
  paymentPromise: paymentPromiseRouter
});
