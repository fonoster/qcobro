## ADDED Requirements

### Requirement: Pre-recorded calls speak in the template's voice

Every pre-recorded dispatch, from the campaigns engine or manual outreach, SHALL carry the
template's `voice` in the call metadata as a Fonoster catalog id (`<provider>/<voiceId>`, the
provider taken from the deployment's voice catalog). The VoiceServer SHALL pass it on everything
it speaks: the script, its replays, the menu messages and the opt-out confirmation. When the
metadata has no voice, the VoiceServer SHALL name none, and the shared Fonoster app's own voice
speaks.

#### Scenario: The template's voice speaks the whole call

- **WHEN** a call is dispatched from a `VOICE_PRERECORDED` template, by a campaign or manually
- **THEN** its metadata carries the template's voice as `<provider>/<voiceId>`
- **AND** the script, its replays, the menu messages and the opt-out confirmation are all spoken
  with that voice

#### Scenario: No voice in the metadata

- **WHEN** a session's metadata has no voice (a call dispatched before this capability existed)
- **THEN** the VoiceServer names no voice and the app's own voice speaks

### Requirement: Pre-recorded calls fall back to the app's voice

When Fonoster reports a non-fatal error for a line spoken in the template's voice, the VoiceServer
SHALL log a warning and repeat that line once without a voice, and SHALL speak the rest of the
call without one. It SHALL NOT repeat a line that failed because the session ended. When a line
can't be spoken at all, the VoiceServer SHALL hang up rather than leave the call open in silence.

#### Scenario: Fonoster can't speak with the template's voice

- **WHEN** Fonoster answers the script with a non-fatal error, such as `invalid_catalog_id`,
  `key_unavailable` or `provider_unavailable`
- **THEN** a warning naming the voice is logged and the script is spoken again in the app's voice
- **AND** the menu messages and the opt-out confirmation are also spoken in the app's voice

#### Scenario: The callee hangs up while a line is playing

- **WHEN** the session ends during a line spoken in the template's voice
- **THEN** the line is not repeated

#### Scenario: Nothing can be spoken

- **WHEN** the script also fails in the app's voice
- **THEN** the VoiceServer hangs up
- **AND** the completion reports that the script did not play
