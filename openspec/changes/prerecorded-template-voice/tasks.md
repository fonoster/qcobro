## 1. Dispatch

- [x] 1.1 `@qcobro/common`: `dispatchOutreachSchema.voice` and `DispatchDeps.fonosterVoices`
- [x] 1.2 `dispatchOutreach` puts the voice's catalog id in the pre-recorded metadata; tests
- [x] 1.3 The engine and the outreach router pass the template's voice; tests for both

## 2. Voice server

- [x] 2.1 Every say carries the metadata's voice, omitted when absent; tests
- [x] 2.2 One fallback to the app's voice, with a warning; hang up when a line can't be spoken; tests, also against the real `@fonoster/voice` session

## 3. Docs

- [x] 3.1 README pre-recorded section, code comments, `prerecorded-audio` purpose

## 4. Verify

- [x] 4.1 `npm run typecheck && npm run lint && npm test --workspace=mods/apiserver && npm test --workspace=mods/common`
