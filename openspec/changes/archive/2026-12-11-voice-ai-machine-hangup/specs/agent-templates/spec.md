## ADDED Requirements

### Requirement: Voz IA templates hang up on a detected machine

A VOICE_AI template's `VoiceAiConfig` SHALL carry `hangupOnMachineDetected Boolean`, `true` by
default, including for every template that existed before the field. When it is `true`, the
synced Fonoster application SHALL have answering-machine detection on and set to hang up on a
machine (`amd: { enabled: true, hangupOnMachine: true }`); when it is `false`, the application
SHALL have no answering-machine detection. The console's Voz IA create and edit forms SHALL
offer it as a switch, and the template detail SHALL show it. A new template's idle timeout
SHALL default to 15000 milliseconds.

#### Scenario: A new Voz IA template hangs up on machines

- **WHEN** a VOICE_AI template is created without `hangupOnMachineDetected` supplied
- **THEN** the template is stored with `hangupOnMachineDetected: true`
- **AND** the synced Fonoster application has `amd.enabled` and `amd.hangupOnMachine` `true`

#### Scenario: Turning it off removes detection

- **WHEN** an operator saves a VOICE_AI template with `hangupOnMachineDetected` set to `false`
- **THEN** the synced Fonoster application has no `amd` setting

#### Scenario: The create form pre-fills 15 seconds of idle time

- **WHEN** an operator opens the create form for a Voz IA template
- **THEN** the idle timeout is pre-filled as `15000`
