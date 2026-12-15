## Context

`@fonoster/voice`'s `say` takes a `voice` (a catalog id). When Fonoster (v0.69.1) can't use it,
AppBridge sends a non-fatal `error` whose `relatesTo` is the speak command, and the SDK rejects
that pending `say()` with a `SessionError`:

- `invalid_catalog_id`: the voice is not in Fonoster's catalog and its provider is not the one of
  the app's `ttsModel`;
- `key_unavailable`: the workspace's key for the provider could not be read;
- `provider_unavailable`, `provider_timeout`, `bad_message`: the voice id was passed on to the
  vendor, which refused it (a voice deleted at the vendor gets here) or failed.

A vendor that rejects the key itself is a fatal error: Fonoster ends the call. When the callee
hangs up, the pending say rejects with `SessionEndedError` instead.

## Decisions

- **The catalog id is resolved at dispatch**, where the deployment's voice catalog is at hand,
  with the same `voiceCatalogIdForVoice` the Voz IA client uses. The voice server passes on what
  it gets.
- **Fall back on any non-fatal `SessionError`**, not on a list of codes: a stale vendor voice
  surfaces as a generic provider error. `SessionEndedError` and fatal errors are never retried.
- **Fall back once per call.** After it, the rest of the call uses the app's voice, so one call
  doesn't switch voices back and forth or wait for the same failure on each line.
- **A vendor failure halfway through a line also repeats the line from the start.** The SDK
  doesn't say whether audio had started. Hearing the message again in full beats a cut message.
- **`language` is not sent.** Fonoster's TTS adapters (ElevenLabs, Deepgram) ignore it: the voice
  and its model decide how the text sounds.
- **Hang up when a say fails for good.** `runPrerecordedCall` swallows the error to report the
  completion, so the SDK's own hang-up-on-error never ran and the callee was left in silence.

## Risks

- A template voice whose provider has a rejected key in the workspace now ends the call, where the
  app's voice (on another provider) would have spoken. QCobro can't recover: the session is over.
