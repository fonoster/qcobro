## ADDED Requirements

### Requirement: A Voz IA call ended by machine detection is answered by a machine

On `call_record.sealed` for a VOICE_AI gestión that is not yet decided, when the call record's
`fonoster.amd.hungUp` is `true`, the receiver SHALL set the gestión's `path` to
`ANSWERED_BY_MACHINE` before storing the transcript, and SHALL NOT run the insight or the
outcome decision for it. A record without `hungUp` SHALL be handled as before, whatever its
AMD verdict.

#### Scenario: Voicemail hung up by Fonoster

- **WHEN** a sealed record has `fonoster.amd` with `status: "voicemail"` and `hungUp: true`
- **THEN** the gestión's `path` is `ANSWERED_BY_MACHINE` and it has no `outcome`
- **AND** its transcript is stored and no decision runs

#### Scenario: A verdict without a hangup

- **WHEN** a sealed record has `fonoster.amd.status` `machine` and no `hungUp`
- **THEN** the transcript is stored and the decision runs as for any other call
