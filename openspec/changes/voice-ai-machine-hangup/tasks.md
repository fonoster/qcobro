## 1. Template setting

- [x] 1.1 Migration: `voice_ai_configs.hangupOnMachineDetected BOOLEAN NOT NULL DEFAULT true`; Prisma schema
- [x] 1.2 `@qcobro/common`: VOICE_AI schema and `VoiceAiConfig`/`VoiceApplicationInput` types; `DEFAULT_VOICE_IDLE_OPTIONS.timeout` 15000
- [x] 1.3 `createAgentTemplate`, update path and `syncVoiceApplication` carry the field
- [x] 1.4 `fonosterVoiceApplicationClient.buildRequest` sends `amd` when on; tests
- [ ] 1.5 `@fonoster/sdk` to the release with `amd.hangupOnMachine`

## 2. Outcome

- [x] 2.1 `callRecordHungUpOnMachine(record)` beside `callRecordHasRecording`
- [x] 2.2 `voiceEvents` `call_record.sealed`: path `ANSWERED_BY_MACHINE` and `FAILED`/`UNREACHABLE` first, transcript stored, no decision; `call.ended` after it stores only the duration; tests for both orders
- [x] 2.3 Docs: `concepts/gestiones.mdx` and `api/contact-log.mdx` path values

## 3. Console

- [x] 3.1 Design: the switch in the Voz IA section of the agent drawer (`dashboard-fonoster.pen`)
- [x] 3.2 Form switch, detail row, i18n (reuse the pre-recorded copy)

## 4. Verify

- [x] 4.1 `npm run typecheck && npm test --workspace=mods/apiserver && npm test --workspace=mods/common && npm test --workspace=mods/webapp`
- [ ] 4.2 `bash .devcontainer/ci-e2e.sh`
