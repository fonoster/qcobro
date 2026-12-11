import type {
  AgentType,
  CreateAgentTemplateInput,
  UpdateAgentTemplateInput,
  DeleteAgentTemplateInput
} from "../schemas/agentTemplates.js";

export interface AgentTemplateRecord {
  id: string;
  workspaceRef: string;
  name: string;
  type: AgentType;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface VoiceAiConfigRecord {
  templateId: string;
  fonosterAppName: string;
  fonosterAppRef: string | null;
  voice: string;
  systemPrompt: string;
  firstMessage: string | null;
  language: string;
  /** Line spoken when the caller goes silent. */
  idleMessage: string;
  /** Milliseconds to wait for caller speech before speaking `idleMessage`; ≥ 3000. */
  idleTimeout: number;
  /** Consecutive idle timeouts tolerated before the call ends; ≥ 1. */
  idleMaxTimeoutCount: number;
  /** The caller can interrupt the agent while it is speaking. */
  allowUserBargeIn: boolean;
  /** Fonoster hangs up when its AMD finds a machine (the app's `amd.hangupOnMachine`). */
  hangupOnMachineDetected: boolean;
}

export interface VoicePrerecordedConfigRecord {
  templateId: string;
  fonosterAppName: string;
  fonosterAppRef: string | null;
  voice: string;
  script: string;
  language: string;
  repeatDigit: string | null;
  repeatMessage: string | null;
  maxRepeats: number | null;
  optOutDigit: string | null;
  optOutMessage: string | null;
  optOutConfirmationMessage: string | null;
  /** Hang up instead of playing the script when AMD reports the call was picked up by a
   *  machine. Defaults `true` in the database; always populated for a persisted row. */
  hangupOnMachineDetected: boolean;
}

export interface SmsConfigRecord {
  templateId: string;
  messageBody: string;
  senderId: string | null;
}

export interface EmailConfigRecord {
  templateId: string;
  subject: string;
  messageBody: string;
  fromName: string;
  fromEmail: string;
}

export interface WhatsAppConfigRecord {
  templateId: string;
  templateName: string;
  messageBody: string;
}

/** A child-config delegate exposing the create/read/update calls the functions use. */
interface ChildConfigDelegate<R> {
  create(args: { data: Record<string, unknown> }): Promise<R>;
  update(args: { where: { templateId: string }; data: Record<string, unknown> }): Promise<R>;
  findUnique(args: { where: { templateId: string } }): Promise<R | null>;
}

export interface AgentTemplateClient {
  agentTemplate: {
    findMany(args: {
      where: { workspaceRef: string; type?: AgentType; archivedAt?: Date | null };
      orderBy?: { createdAt: "asc" | "desc" };
    }): Promise<AgentTemplateRecord[]>;

    findFirst(args: {
      where: { id: string; workspaceRef: string };
    }): Promise<AgentTemplateRecord | null>;

    findFirstOrThrow(args: {
      where: { id: string; workspaceRef: string };
    }): Promise<AgentTemplateRecord>;

    create(args: { data: Record<string, unknown> }): Promise<AgentTemplateRecord>;

    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<AgentTemplateRecord>;

    delete(args: { where: { id: string } }): Promise<AgentTemplateRecord>;
  };

  voiceAiConfig: ChildConfigDelegate<VoiceAiConfigRecord>;
  voicePrerecordedConfig: ChildConfigDelegate<VoicePrerecordedConfigRecord>;
  smsConfig: ChildConfigDelegate<SmsConfigRecord>;
  emailConfig: ChildConfigDelegate<EmailConfigRecord>;
  whatsAppConfig: ChildConfigDelegate<WhatsAppConfigRecord>;

  campaign: {
    count(args: {
      where: { agentTemplateId: string; status?: { not: "ARCHIVED" } };
    }): Promise<number>;
  };

  $transaction<T>(fn: (tx: AgentTemplateClient) => Promise<T>): Promise<T>;
}

export type { CreateAgentTemplateInput, UpdateAgentTemplateInput, DeleteAgentTemplateInput };
