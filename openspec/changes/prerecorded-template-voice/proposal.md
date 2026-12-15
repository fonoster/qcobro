## Why

The voice an operator picks on a `VOICE_PRERECORDED` template has no effect. Every pre-recorded
call runs on one shared Fonoster STREAM app, the dispatch doesn't send the template's voice, and
the voice server speaks without naming one, so the app's own voice is always heard (confirmed in
production on 2026-12-14). Voz IA is not affected: each template has its own app, with its voice.

## What Changes

- Every pre-recorded dispatch (campaigns engine and manual outreach) carries the template's voice
  in the call metadata, as a Fonoster catalog id (`<provider>/<voiceId>`).
- The voice server passes it on every say: the script, its replays, the menu messages and the
  opt-out confirmation. Without one in the metadata (calls dispatched before the deploy), the
  app's voice speaks, as today.
- If Fonoster can't speak with that voice, the line is repeated once in the app's voice, which
  then speaks the rest of the call, and a warning is logged.
- A call on which nothing can be spoken is hung up instead of staying open in silence.

## Capabilities

### Modified Capabilities

- `prerecorded-audio`: the call is spoken in the template's voice, with the app's voice as fallback.

## Impact

- `@qcobro/common` (`dispatchOutreachSchema.voice`, `DispatchDeps.fonosterVoices`),
  `dispatchOutreach`, the engine, the outreach router and tRPC context, `voiceServer`.
- No change to the Prisma schema, `qcobro.json`, the console or dependencies.
- Templates whose stored voice was ignored until now start speaking in it.
