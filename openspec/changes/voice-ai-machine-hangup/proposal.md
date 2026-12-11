## Why

A Voz IA campaign spends a full conversation on every voicemail: the agent greets, waits,
prompts "¿Se encuentra en la línea?" three times and gives up, 40 to 50 seconds a call. Pre-recorded
templates already hang up when Fonoster's answering-machine detection (AMD) finds a machine
(`hangupOnMachineDetected`); Voz IA templates have no equivalent, and their Fonoster app doesn't
even turn AMD on. When such a call ends, the outcome decision still runs over the agent's
greeting and records `path: ENGAGED`.

Separately, the default idle timeout of 8 seconds is too short for a phone call: callers who
are still answering hear the idle prompt over their own words.

## What Changes

- **`hangupOnMachineDetected` on Voz IA templates** (`voice_ai_configs`, default `true`, like
  pre-recorded). When on, the synced Fonoster app has `amd: { enabled: true, hangupOnMachine: true }`,
  so Fonoster ends the call as soon as AMD finds voicemail, a machine or an IVR. When off, the
  app has no AMD, as today.
- **The console's Voz IA form and detail** show the switch, with the pre-recorded copy.
- **A call Fonoster hung up on its AMD verdict is recorded as answered by a machine**: on
  `call_record.sealed`, when the record's `fonoster.amd.hungUp` is `true`, the gestión gets
  `path: ANSWERED_BY_MACHINE` and `delivery: FAILED` (`UNREACHABLE`), like a pre-recorded call
  that met a machine; it keeps its answered duration and is billed for it, and the outcome
  decision does not run. The transcript is still
  stored.
- **The default idle timeout is 15 seconds** (was 8). Existing templates keep their value.
- `@fonoster/sdk` moves to the release that has `amd.hangupOnMachine` (fonoster/fonoster#1462).

## Capabilities

### Modified Capabilities

- `agent-templates`: Voz IA templates gain `hangupOnMachineDetected`.
- `voice-events-hook`: a call ended by AMD records `ANSWERED_BY_MACHINE` and skips the decision.
- `account-contact-log`: the sweep is no longer the only source of a Voz IA
  `ANSWERED_BY_MACHINE`; the sealed record's `fonoster.amd.hungUp` is the other.

## Impact

- `mods/apiserver/prisma` (one column, default `true`), `@qcobro/common` schemas and types,
  `fonosterVoiceApplicationClient`, `syncVoiceApplication`, `createAgentTemplate`,
  `rest/voiceEvents.ts`, the console's agent template form and detail, i18n.
- Existing Voz IA templates get the setting on, but their Fonoster app changes only when the
  template is next saved.
- Needs the Fonoster release with fonoster/fonoster#1462 deployed first.
