# agent-templates Specification

## Purpose

TBD — created by syncing change campaigns-core. Update Purpose after archive.

## Requirements

### Requirement: AgentTemplate as a first-class workspace entity

An `AgentTemplate` SHALL be a named, reusable agent configuration scoped to a workspace.
It SHALL have a `type` that determines which channel it operates on:
`VOICE_AI`, `VOICE_PRERECORDED`, `SMS`, `EMAIL`, `WHATSAPP`.

Type-specific configuration SHALL be stored in a separate child table linked by
`templateId` — never mixed into the base table. The base table holds only identity
fields: `id`, `workspaceRef`, `name`, `type`, `archivedAt`, `createdAt`, `updatedAt`.

The base table SHALL NOT carry a `collectionStrategy` field, nor any performance
counters (`totalCalls`, `totalPromises`, `totalRecovered`, `successRate`). Agent
templates are pure configuration; outreach outcomes are recorded on contact logs and
aggregated at query time where needed, not denormalized onto the template.

#### Scenario: Operator creates a VOICE_AI template

- **WHEN** an operator submits the create agent template form with name, type VOICE_AI,
  voice selection, system prompt, first message, and language
- **THEN** a base `AgentTemplate` record is created
- **AND** a `VoiceAiConfig` child record is created linked to it
- **AND** the template appears in the agent templates list

#### Scenario: Operator creates an SMS template

- **WHEN** an operator submits the form with name, type SMS, and message body
- **THEN** a base `AgentTemplate` record is created
- **AND** an `SmsConfig` child record is created linked to it

#### Scenario: Template type is immutable after creation

- **WHEN** an operator attempts to change the type of an existing template
- **THEN** the system SHALL reject the update with a validation error

### Requirement: Agent template archived state is a single timestamp

An `AgentTemplate` SHALL NOT carry a status enum. Instead it has an optional `archivedAt`
timestamp: when unset the template is **active**, when set it is **archived** and hidden
from the default list. Archiving and restoring are toggles, not status selections. The
agent templates list SHALL default to showing only active templates; archived templates
SHALL only appear when the operator enables a "Mostrar archivados" toggle.

#### Scenario: Operator archives a template

- **WHEN** an operator archives an agent template from its row actions
- **THEN** the template's `archivedAt` is set to the current time
- **AND** the template is hidden from the default list

#### Scenario: Operator restores a template

- **WHEN** an operator restores an archived template
- **THEN** the template's `archivedAt` is cleared
- **AND** the template reappears in the default list

#### Scenario: Default list excludes archived templates

- **WHEN** the agent templates list is loaded with the toggle off
- **THEN** only templates with no `archivedAt` are returned

### Requirement: Voice template config fields

Voice templates (`VOICE_AI` and `VOICE_PRERECORDED`) SHALL store the following in
their respective child tables:

**VoiceAiConfig** (for `VOICE_AI`):

- `fonosterAppName String` — the name of the Fonoster application
- `fonosterAppRef String?` — the Fonoster application ID, populated after sync
- `voice String` — voice identifier (provider-specific, e.g. ElevenLabs voice ID)
- `systemPrompt String` — the AI agent's persona and instructions
- `firstMessage String?` — the opening line spoken to the contact; optional, an agent may
  rely on the system prompt alone with no scripted opening line
- `language String` — language code; one of `es-419` (Latin American Spanish, the default for
  new templates), `en`, or `multi` — the last meaning the agent's callers are expected to mix
  languages, so speech recognition accepts more than one
- `idleMessage String` — the line the agent speaks when the caller has gone silent,
  prompting them to re-engage; non-empty
- `idleTimeout Int` — how long, in **milliseconds**, the agent waits for caller speech
  before speaking `idleMessage`; an integer of at least `3000`, with no upper bound
- `idleMaxTimeoutCount Int` — how many consecutive idle timeouts the agent tolerates
  before ending the call; an integer of at least `1`, with no upper bound
- `allowUserBargeIn Boolean` — when `true`, the caller can interrupt the agent while it is
  speaking; defaults to `false`

The three idle fields are conceptually required — the database columns are NOT NULL, the
console form rejects an empty value, and every synced Fonoster application always carries
them — but a template saved without them explicitly set SHALL be stored with the
deployment's idle-option defaults rather than rejected. The defaults are a single value
shared by the migration backfill, the console create form's pre-fill, and the ephemeral
evaluation path.

`allowUserBargeIn` SHALL be stored as `false` for any template saved without it, including
every template that existed before the field, so that such a template behaves exactly as it
did before.

**VoicePrerecordedConfig** (for `VOICE_PRERECORDED`):

- `fonosterAppName String` — the name of the Fonoster application
- `fonosterAppRef String?` — the Fonoster application ID, populated after sync
- `voice String` — voice identifier used for TTS generation
- `script String` — the full script text to be converted to speech
- `language String` — language code; one of `es-419` (the default for new templates) or `en`.
  `multi` is not offered: a pre-recorded call recognizes no speech
- `repeatDigit String?` — single DTMF digit (`0`-`9`) that replays the script; unset means no
  repeat option is offered
- `repeatMessage String?` — spoken prompt played (once, after the script) inviting the caller
  to press `repeatDigit`; required exactly when `repeatDigit` is set
- `maxRepeats Int?` — how many times the script may be replayed in one call; only meaningful
  when `repeatDigit` is set; defaults to 2 when omitted
- `optOutDigit String?` — single DTMF digit that records an opt-out and ends the call; unset
  means no opt-out option is offered
- `optOutMessage String?` — spoken prompt inviting the caller to press `optOutDigit`; required
  exactly when `optOutDigit` is set
- `optOutConfirmationMessage String?` — spoken prompt played once `optOutDigit` is detected,
  before hangup, closing the interaction out for the caller instead of ending the call with no
  acknowledgment; required exactly when `optOutDigit` is set
- `hangupOnMachineDetected Boolean` — when `true` (the default), the call hangs up instead
  of playing the script if Fonoster's answering-machine detection reports the call was
  picked up by a machine (see `prerecorded-audio`). It works because AMD is enabled on the
  shared pre-recorded app (`--amd-window 2000`).

`VOICE_PRERECORDED` SHALL NOT carry a `firstMessage` field — the `script` is the
complete spoken content.

A template with neither `repeatDigit` nor `optOutDigit` set offers no DTMF menu at all —
this is the default, and it is behaviorally identical to a template saved before this
capability existed.

#### Scenario: Voice template syncs to Fonoster on save

- **WHEN** an operator saves a voice agent template
- **THEN** the system attempts to create or update the corresponding Fonoster application
- **AND** on success, `fonosterAppRef` is populated with the Fonoster application ID
- **AND** the template UI shows a "Sincronizado" status indicator

#### Scenario: VOICE_AI template saved without a first message

- **WHEN** an operator saves a VOICE_AI template leaving the first message empty
- **THEN** the template is saved with no first message
- **AND** the agent relies on its system prompt for the opening of the conversation

#### Scenario: VOICE_AI template carries per-template idle options to Fonoster

- **WHEN** an operator saves a VOICE_AI template with `idleMessage`, `idleTimeout`, and
  `idleMaxTimeoutCount` set
- **THEN** the values are persisted on the `VoiceAiConfig` row
- **AND** the synced Fonoster application's `conversationSettings.idleOptions` carries
  `message`, `timeout`, and `maxTimeoutCount` equal to those three values, overriding any
  deployment-wide default

#### Scenario: VOICE_AI template saved without explicit idle options gets the deployment defaults

- **WHEN** a VOICE_AI template is created without `idleMessage`, `idleTimeout`, or
  `idleMaxTimeoutCount` supplied (for example an `agents:create` call or an eval template
  that omits them)
- **THEN** the template is stored with the deployment's default idle message, default idle
  timeout in milliseconds, and default max timeout count
- **AND** those same default values are what the synced Fonoster application's
  `conversationSettings.idleOptions` carries

#### Scenario: Idle timeout below the minimum is rejected

- **WHEN** an operator saves a VOICE_AI template with `idleTimeout` less than `3000`
  milliseconds, or `idleMaxTimeoutCount` less than `1`, or an empty `idleMessage`
- **THEN** the save is rejected with a structured validation error naming the offending
  field

#### Scenario: VOICE_AI template saved without barge-in keeps it off

- **WHEN** a VOICE_AI template is created without `allowUserBargeIn` supplied
- **THEN** the template is stored with `allowUserBargeIn: false`
- **AND** the synced Fonoster application's `conversationSettings.allowUserBargeIn` is `false`

#### Scenario: Barge-in setting reaches the synced application

- **WHEN** an operator saves a VOICE_AI template with `allowUserBargeIn` set to `true`
- **THEN** the synced Fonoster application's `conversationSettings.allowUserBargeIn` is
  `true`

#### Scenario: New voice templates default to Latin American Spanish

- **WHEN** an operator opens the create form for a voice agent template
- **THEN** the language is pre-selected as `es-419`
- **AND** the synced Fonoster application's `speech.language` is `es-419` unless the operator
  picks another language, and its `speech.sttModel` is `deepgram/nova-3`

#### Scenario: Multilingual language switches the synced application to Deepgram's multi mode

- **WHEN** an operator saves a VOICE_AI template with `language` set to `multi`
- **THEN** the synced Fonoster application's `speech.language` is `multi`
- **AND** its `speech.sttModel` is `deepgram/nova-3`, which accepts `multi`

#### Scenario: Multilingual is not offered for pre-recorded templates

- **WHEN** an operator creates or edits a `VOICE_PRERECORDED` template
- **THEN** the language options are `es-419` and `en` only

#### Scenario: Template saves locally even if Fonoster sync fails

- **WHEN** the Fonoster API is unavailable during a template save
- **THEN** the template is saved locally with `fonosterAppRef` remaining null
- **AND** the UI shows an "Error de sincronización" warning
- **AND** the operator can retry the sync manually

#### Scenario: A DTMF digit requires its message

- **WHEN** an operator saves a `VOICE_PRERECORDED` template with `repeatDigit` set and
  `repeatMessage` empty (or vice versa)
- **THEN** the save is rejected with a structured validation error naming the missing field
- **AND** the same rule applies independently to `optOutDigit`/`optOutMessage`

#### Scenario: The opt-out digit also requires its confirmation message

- **WHEN** an operator saves a `VOICE_PRERECORDED` template with `optOutDigit` and
  `optOutMessage` set but `optOutConfirmationMessage` empty
- **THEN** the save is rejected with a structured validation error naming the missing field
- **AND** setting `optOutConfirmationMessage` with `optOutDigit` empty is rejected the same way

#### Scenario: Repeat and opt-out digits must differ

- **WHEN** an operator saves a `VOICE_PRERECORDED` template with `repeatDigit` and
  `optOutDigit` both set to the same digit
- **THEN** the save is rejected with a structured validation error

#### Scenario: A template with no digits configured is unchanged from before this capability

- **WHEN** an operator saves a `VOICE_PRERECORDED` template leaving both digit fields empty
- **THEN** the template saves with no DTMF menu, identical to a pre-existing template

#### Scenario: A new VOICE_PRERECORDED template defaults to hanging up on a detected machine

- **WHEN** an operator creates a `VOICE_PRERECORDED` template without explicitly setting
  `hangupOnMachineDetected`
- **THEN** the template is stored with `hangupOnMachineDetected: true`

#### Scenario: An operator turns off the hang-up behavior for one template

- **WHEN** an operator saves a `VOICE_PRERECORDED` template with `hangupOnMachineDetected`
  set to `false`
- **THEN** the template is stored with that value
- **AND** a detected machine on a call dispatched from that template does not trigger a
  hang-up (see `prerecorded-audio`)

### Requirement: Voice catalog is sourced from deployment config

The set of selectable voices SHALL come from the deployment configuration
(`qcobro.json`), not from free-text entry. Each voice entry carries an `id`, `name`,
`language`, `gender`, and `provider` (default `elevenlabs`). The API SHALL expose the
voice catalog through a config query so the console can render a voice picker, and the
stored `voice` value SHALL be one of the catalog `id`s.

#### Scenario: Voice picker is populated from the configured catalog

- **WHEN** an operator opens the voice selector in a voice agent template form
- **THEN** the options shown are the voices configured in `qcobro.json`, labeled by
  name, language, and gender (e.g. "Sofía (es, femenina)")
- **AND** the saved template stores the selected voice's `id`

### Requirement: Documented template variables

The agent templates console SHALL surface a few example template variables and a link
to documentation that lists the full set. Templates may embed these account
placeholders, which the engine substitutes before dispatch; the supported set includes
the firstName, lastName, principalAmount, and outstandingBalance variables.

#### Scenario: Console links operators to the template-variable reference

- **WHEN** an operator views the agent templates list
- **THEN** the page shows example variables (firstName, principalAmount,
  outstandingBalance) and a link to the template-variable documentation

### Requirement: Text channel template config fields

Text channel templates SHALL store the following in their respective child tables:

**SmsConfig** (for `SMS`):

- `messageBody String` — message text; supports `{{firstName}}`, `{{lastName}}`,
  `{{principalAmount}}`, `{{outstandingBalance}}` placeholders
- `senderId String?` — optional sender identifier

**EmailConfig** (for `EMAIL`):

- `subject String` — email subject line; supports placeholders
- `messageBody String` — email body (plain text or HTML); supports placeholders
- `fromName String` — display name for the sender
- `fromEmail String` — sender email address

**WhatsAppConfig** (for `WHATSAPP`):

- `templateId String` — the Meta template id the operator enters; QCobro fetches the template from
  the workspace's WABA to resolve and preview it
- `templateName String` — WhatsApp pre-approved template name, resolved from the entered template id
- `messageBody String` — the template body fetched from Meta (the named `{{vars}}` sent as Meta
  named template parameters). This is a **read-only cached preview**, not operator-authored text.
- `systemPrompt String` — the AI agent's behavior for the conversation after the customer replies
  (mirrors `EmailConfig`; a `WHATSAPP` agent is smart, not one-shot)
- `maxReplies Int` — maximum automated agent replies per gestión (mirrors `EmailConfig`)

Unlike `SmsConfig`/`EmailConfig`, the WHATSAPP **opener body is not editable** in QCobro: the
template is owned and approved in Meta Business Manager. The agent-template modal instead takes a
Meta **template id**, fetches the template from the workspace's WABA, and renders its body
read-only. The `systemPrompt` and `maxReplies` ARE operator-authored, exactly like the email
agent. The Meta template-send language is **not** stored on the config — it is sourced from the
workspace's WhatsApp integration (`WhatsAppIntegration.defaultLanguage`; see
`workspace-integrations`); `WhatsAppConfig` carries no `language` field.

#### Scenario: Message body supports account placeholders

- **WHEN** the engine dispatches an SMS using a template with `{{firstName}}` in the body
- **THEN** the placeholder is replaced with the account holder's first name before sending

#### Scenario: WhatsApp named parameters use Meta's snake_case format

- **GIVEN** Meta rejects named template parameters that are not lowercase snake_case (e.g. it
  accepts `{{first_name}}` but not `{{firstName}}`)
- **WHEN** the engine dispatches a WhatsApp template whose body contains a snake_case
  placeholder, e.g. `{{first_name}}` or `{{outstanding_balance}}`
- **THEN** the engine maps it to the camelCase account field of the same name (`firstName`,
  `outstandingBalance`) and sends the resolved value as that literal snake_case named
  parameter
- **AND** the documented variable reference lists each variable's WhatsApp (snake_case) name
  alongside its camelCase name used by every other channel

#### Scenario: WhatsApp template is fetched by id and previewed read-only

- **WHEN** an operator creates a `WHATSAPP` agent template and enters a Meta template id
- **THEN** QCobro fetches that template from the workspace's WABA and renders its body read-only in
  the modal as a preview
- **AND** stores the resolved `templateName` and the fetched body as `messageBody`
- **AND** the operator cannot edit the body text

#### Scenario: WhatsApp template requires a configured workspace integration

- **WHEN** an operator opens the `WHATSAPP` agent-template modal in a workspace with no WhatsApp
  integration
- **THEN** the template cannot be created, because fetching the template body requires WABA
  credentials

#### Scenario: WhatsApp agent stores conversation behavior

- **WHEN** an operator creates a `WHATSAPP` agent template
- **THEN** the editable `systemPrompt` and `maxReplies` are stored alongside the read-only
  template fields
- **AND** they drive the AI agent's replies after the customer responds, exactly like the `EMAIL` agent

### Requirement: A campaign references one AgentTemplate

A `Campaign` SHALL reference exactly one `AgentTemplate` by ID. The template determines
the channel used for all dispatches in that campaign. The `agentTemplateId` is
immutable after campaign creation.

#### Scenario: Campaign cannot reference a template from another workspace

- **WHEN** an operator attempts to create a campaign referencing a template not owned
  by the active workspace
- **THEN** the system SHALL reject the request with a validation error

#### Scenario: Campaign list for template selection shows only workspace templates

- **WHEN** the operator opens the agent template selector in the create campaign modal
- **THEN** only templates belonging to the active workspace are shown

### Requirement: EMAIL agent autopilot configuration

An EMAIL agent template SHALL carry a `systemPrompt` (the autopilot's decision brain) and an
optional per-agent reply cap (`maxReplies`), in addition to the existing `subject`,
`messageBody` (the initial collection notice), `fromName`, and `fromEmail`. The
`systemPrompt` SHALL be required when creating an EMAIL agent. When `maxReplies` is omitted,
the effective cap SHALL fall back to the deployment default from configuration.

#### Scenario: Creating an EMAIL agent requires a system prompt

- **WHEN** an EMAIL agent template is created without a `systemPrompt`
- **THEN** validation fails with a structured error and no template is created

#### Scenario: Reply cap falls back to the deployment default

- **WHEN** an EMAIL agent is created without `maxReplies`
- **THEN** its effective reply cap is the deployment default from the `resend` config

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
