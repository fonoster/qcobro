import type { Prisma, PrismaClient } from "@prisma/client";
import type { EngineCampaign, EngineCandidate, EngineClient } from "./engine.js";

/**
 * The engine's read surface backed by Prisma. The engine runs across ALL workspaces
 * (it is not workspace-scoped like the tRPC procedures), so these queries filter by
 * status/portfolio, not by `workspaceRef`.
 */
/** The account columns a candidate carries: the stored account and the engine's own. */
const CANDIDATE_COLUMNS = {
  id: true,
  portfolioId: true,
  externalId: true,
  fullName: true,
  phone: true,
  email: true,
  preferredLanguage: true,
  bestTimeToCall: true,
  customerSegment: true,
  principalAmount: true,
  outstandingPrincipal: true,
  termsAmount: true,
  termsFrequency: true,
  termsLength: true,
  outstandingBalance: true,
  daysPastDue: true,
  missedInstallments: true,
  lastPaymentDate: true,
  lastPaymentAmount: true,
  negotiationOptions: true,
  lastSyncedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  intentStatus: true,
  suppressUntil: true,
  syncRejectedAt: true
} as const satisfies Prisma.PortfolioAccountSelect;

export function createPrismaEngineClient(prisma: PrismaClient): EngineClient {
  return {
    async listActiveCampaigns(): Promise<EngineCampaign[]> {
      const rows = await prisma.campaign.findMany({
        where: { status: "ACTIVE" },
        include: {
          agentTemplate: {
            include: {
              voiceAiConfig: true,
              voicePrerecordedConfig: true,
              smsConfig: true,
              emailConfig: true,
              whatsAppConfig: true
            }
          },
          portfolios: { select: { portfolioId: true } },
          whatsAppSenderNumber: { select: { phoneNumberId: true } }
        },
        orderBy: { createdAt: "asc" }
      });

      return rows.map((c) => ({
        id: c.id,
        name: c.name,
        workspaceRef: c.workspaceRef,
        status: c.status,
        startDate: c.startDate,
        endDate: c.endDate,
        daysOfWeek: c.daysOfWeek,
        startTime: c.startTime,
        endTime: c.endTime,
        maxAttemptsPerAccount: c.maxAttemptsPerAccount,
        maxAttemptsPerDay: c.maxAttemptsPerDay,
        agentTemplate: c.agentTemplate
          ? {
              type: c.agentTemplate.type,
              voiceAiConfig: c.agentTemplate.voiceAiConfig
                ? {
                    fonosterAppRef: c.agentTemplate.voiceAiConfig.fonosterAppRef,
                    systemPrompt: c.agentTemplate.voiceAiConfig.systemPrompt,
                    firstMessage: c.agentTemplate.voiceAiConfig.firstMessage
                  }
                : null,
              voicePrerecordedConfig: c.agentTemplate.voicePrerecordedConfig
                ? {
                    fonosterAppRef: c.agentTemplate.voicePrerecordedConfig.fonosterAppRef,
                    voice: c.agentTemplate.voicePrerecordedConfig.voice,
                    script: c.agentTemplate.voicePrerecordedConfig.script,
                    repeatDigit: c.agentTemplate.voicePrerecordedConfig.repeatDigit,
                    repeatMessage: c.agentTemplate.voicePrerecordedConfig.repeatMessage,
                    maxRepeats: c.agentTemplate.voicePrerecordedConfig.maxRepeats,
                    optOutDigit: c.agentTemplate.voicePrerecordedConfig.optOutDigit,
                    optOutMessage: c.agentTemplate.voicePrerecordedConfig.optOutMessage,
                    optOutConfirmationMessage:
                      c.agentTemplate.voicePrerecordedConfig.optOutConfirmationMessage,
                    hangupOnMachineDetected:
                      c.agentTemplate.voicePrerecordedConfig.hangupOnMachineDetected
                  }
                : null,
              smsConfig: c.agentTemplate.smsConfig
                ? {
                    messageBody: c.agentTemplate.smsConfig.messageBody,
                    normalizeGsm7: c.agentTemplate.smsConfig.normalizeGsm7
                  }
                : null,
              emailConfig: c.agentTemplate.emailConfig
                ? {
                    subject: c.agentTemplate.emailConfig.subject,
                    messageBody: c.agentTemplate.emailConfig.messageBody,
                    systemPrompt: c.agentTemplate.emailConfig.systemPrompt,
                    maxReplies: c.agentTemplate.emailConfig.maxReplies
                  }
                : null,
              whatsAppConfig: c.agentTemplate.whatsAppConfig
                ? {
                    templateName: c.agentTemplate.whatsAppConfig.templateName,
                    messageBody: c.agentTemplate.whatsAppConfig.messageBody
                  }
                : null
            }
          : null,
        portfolios: c.portfolios,
        whatsAppSenderNumberId: c.whatsAppSenderNumberId,
        whatsAppSenderPhoneNumberId: c.whatsAppSenderNumber?.phoneNumberId ?? null
      }));
    },

    async listCandidates(campaignId: string, portfolioIds: string[]): Promise<EngineCandidate[]> {
      if (portfolioIds.length === 0) return [];
      // Every column a template can render (see buildOutreachContext), plus what the engine
      // decides on; not the hand-correction record, and only this campaign's state.
      return prisma.portfolioAccount.findMany({
        where: { portfolioId: { in: portfolioIds }, archivedAt: null },
        select: {
          ...CANDIDATE_COLUMNS,
          campaignStates: {
            where: { campaignId },
            select: {
              attemptCount: true,
              attemptsToday: true,
              lastAttemptAt: true,
              suppressUntil: true
            }
          }
        }
      });
    },

    async completeCampaign(id: string): Promise<void> {
      await prisma.campaign.update({ where: { id }, data: { status: "COMPLETED" } });
    },

    async autopauseCampaign(id: string): Promise<void> {
      await prisma.campaign.update({
        where: { id },
        data: { status: "PAUSED", pauseReason: "AUTO_ERROR_THRESHOLD" }
      });
    }
  };
}
