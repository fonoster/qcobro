import {
  createAgentTemplateSchema,
  withErrorHandlingAndValidation,
  type AgentTemplateClient,
  type CreateAgentTemplateInput,
  type VoiceApplicationClient
} from "@qcobro/common";
import { syncVoiceAiApplication } from "./syncVoiceApplication.js";

/**
 * Creates an agent template: a base `AgentTemplate` row plus the one child
 * config row for its channel type, in a single transaction. Type-specific
 * required fields are enforced by the discriminated-union schema.
 *
 * For VOICE_AI, after the records are written the template is synced to Fonoster
 * (best-effort): on success `fonosterAppRef` is populated; on failure the template
 * stays saved locally and unsynced, and the operator can re-sync manually.
 */
export function createCreateAgentTemplate(
  client: AgentTemplateClient,
  workspaceRef: string,
  voiceApplications?: VoiceApplicationClient | null
) {
  const fn = async (params: CreateAgentTemplateInput) => {
    const base = await client.$transaction(async (tx) => {
      const base = await tx.agentTemplate.create({
        data: {
          workspaceRef,
          name: params.name,
          type: params.type
        }
      });

      switch (params.type) {
        case "VOICE_AI":
          await tx.voiceAiConfig.create({
            data: {
              templateId: base.id,
              fonosterAppName: params.fonosterAppName ?? params.name,
              voice: params.voice,
              systemPrompt: params.systemPrompt,
              firstMessage: params.firstMessage ?? null,
              language: params.language,
              // Always present after schema parse — the three fields carry `.default()`
              // pointing at DEFAULT_VOICE_IDLE_OPTIONS.
              idleMessage: params.idleMessage,
              idleTimeout: params.idleTimeout,
              idleMaxTimeoutCount: params.idleMaxTimeoutCount,
              // `.default(false)` in the schema.
              allowUserBargeIn: params.allowUserBargeIn,
              // `.default(true)` in the schema.
              hangupOnMachineDetected: params.hangupOnMachineDetected
            }
          });
          break;
        case "VOICE_PRERECORDED":
          await tx.voicePrerecordedConfig.create({
            data: {
              templateId: base.id,
              fonosterAppName: params.fonosterAppName ?? params.name,
              voice: params.voice,
              script: params.script,
              language: params.language,
              repeatDigit: params.repeatDigit ?? null,
              repeatMessage: params.repeatMessage ?? null,
              maxRepeats: params.maxRepeats ?? null,
              optOutDigit: params.optOutDigit ?? null,
              optOutMessage: params.optOutMessage ?? null,
              optOutConfirmationMessage: params.optOutConfirmationMessage ?? null,
              hangupOnMachineDetected: params.hangupOnMachineDetected ?? true
            }
          });
          break;
        case "SMS":
          await tx.smsConfig.create({
            data: {
              templateId: base.id,
              messageBody: params.messageBody,
              senderId: params.senderId ?? null,
              normalizeGsm7: params.normalizeGsm7 ?? false
            }
          });
          break;
        case "EMAIL":
          await tx.emailConfig.create({
            data: {
              templateId: base.id,
              subject: params.subject,
              messageBody: params.messageBody,
              fromName: "",
              fromEmail: "",
              systemPrompt: params.systemPrompt,
              maxReplies: params.maxReplies ?? null
            }
          });
          break;
        case "WHATSAPP":
          await tx.whatsAppConfig.create({
            data: {
              templateId: base.id,
              templateName: params.templateName,
              messageBody: params.messageBody,
              systemPrompt: params.systemPrompt,
              maxReplies: params.maxReplies ?? null
            }
          });
          break;
      }

      return base;
    });

    if (params.type === "VOICE_AI" && voiceApplications) {
      try {
        await syncVoiceAiApplication(client, voiceApplications, base.id);
      } catch {
        // Saved locally; fonosterAppRef stays null. The operator can re-sync.
      }
    }

    return base;
  };

  return withErrorHandlingAndValidation(fn, createAgentTemplateSchema);
}
