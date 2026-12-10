-- Per-template hang-up on a detected machine for VOICE_AI agents, on by default like
-- `voice_prerecorded_configs.hangupOnMachineDetected`. The synced Fonoster app gets
-- `amd: { enabled: true, hangupOnMachine: true }` when it's on.
ALTER TABLE "voice_ai_configs" ADD COLUMN "hangupOnMachineDetected" BOOLEAN NOT NULL DEFAULT true;
