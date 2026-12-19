# web-console Specification

## Purpose

TBD - created by archiving change project-foundation. Update Purpose after archive.

## Requirements

### Requirement: React + Vite console shell

The web console SHALL be a React single-page application built with Vite and styled with Tailwind CSS. It SHALL provide an application shell with client-side routing into which feature pages are mounted in later changes.

#### Scenario: App builds and serves

- **WHEN** `npm run build` is executed for the `webapp` package
- **THEN** Vite produces a production build without type or build errors

#### Scenario: Shell provides routing

- **WHEN** the console is loaded
- **THEN** an application shell renders and client-side routing resolves a default route

### Requirement: Type-safe API client wiring

The console SHALL communicate with the apiserver through a tRPC client typed against the apiserver's `AppRouter`, so that API calls are end-to-end type-checked.

#### Scenario: Client is typed against the server

- **WHEN** the console's tRPC client is inspected
- **THEN** it is parameterized by the `AppRouter` type exported by the apiserver

### Requirement: Internationalization-ready text

The console SHALL render all user-facing text through an internationalization layer rather than hardcoded literals, and the active language SHALL be configurable. No language SHALL be assumed as the only option. Every user-facing string on the operator console and the auth/onboarding screens SHALL resolve through the i18n layer, and the message catalogs for the supported locales SHALL have identical key sets (no locale missing a key).

#### Scenario: Text resolved via i18n

- **WHEN** a page renders user-facing copy
- **THEN** the copy is resolved through the i18n layer keyed by message identifiers

#### Scenario: Language is configurable

- **WHEN** the configured language is changed
- **THEN** the console renders user-facing text in the selected language without code changes

#### Scenario: Locales are at parity

- **WHEN** the message catalogs are compared across supported locales
- **THEN** every key present in one locale is present in all others

### Requirement: User language preference

The console SHALL let a user choose their language from the supported locales, persist that choice to their profile, and apply it on load and immediately on change. The persisted preference is the source of truth; a brand-new user gets the default language.

#### Scenario: Changing language persists and applies immediately

- **WHEN** a user selects a different language
- **THEN** the UI re-renders in that language without a reload
- **AND** the choice is persisted so it is applied again on the next visit, including on another device

#### Scenario: Language is restored on load

- **WHEN** a returning user opens the console
- **THEN** it renders in their saved language without first flashing the default

### Requirement: User appearance preference

The console SHALL render in a light or a dark theme. It SHALL let a user choose their
appearance from `System`, `Light`, and `Dark`. Before the user has ever made a choice, the
console SHALL follow the operating system's `prefers-color-scheme`. Choosing `System` SHALL
make the console follow the operating system again, updating live when the OS setting
changes. Choosing `Light` or `Dark` SHALL pin that theme. The persisted preference is the
source of truth; a brand-new user gets `System`.

The choice SHALL be persisted to the user's profile and SHALL be applied on load and
immediately on change, without a reload, including on another device. The console SHALL NOT
flash the wrong theme on first paint.

All user-facing copy introduced for this feature SHALL resolve through the i18n layer, and
the message catalogs for the supported locales SHALL remain at parity (no locale missing a
key).

#### Scenario: New user follows the operating system

- **WHEN** a user who has never chosen an appearance opens the console
- **AND** the operating system is set to dark
- **THEN** the console renders in the dark theme

#### Scenario: Choosing a theme persists and applies immediately

- **WHEN** a user selects `Dark` in their profile
- **THEN** the console re-renders in the dark theme without a reload
- **AND** the choice is persisted so it is applied again on the next visit, including on
  another device

#### Scenario: System option re-follows the operating system

- **WHEN** a user selects `System`
- **AND** the operating system appearance is later toggled
- **THEN** the console theme follows the operating system without a reload

#### Scenario: No flash of the wrong theme

- **WHEN** the console loads with a persisted or OS-derived theme
- **THEN** the first paint is already in that theme

### Requirement: Theme-aware brand logo

The sign-in, workspace list and account pages and the console's sidebar, expanded and collapsed,
SHALL show the Q mark alone. It SHALL take the active theme's primary foreground, so it reads as
dark ink in the light theme and near-white in the dark theme. The favicon SHALL be the same mark.

#### Scenario: Logo adapts to the dark theme

- **WHEN** the console is rendered in the dark theme
- **THEN** the Q mark renders in the near-white foreground color

### Requirement: Sign-in form

The sign-in page SHALL offer only email and password. Tab SHALL move from the email field straight
to the password field, and then to the password recovery link.

#### Scenario: Tab from email to password

- **WHEN** a user presses Tab in the email field
- **THEN** the password field takes the focus

### Requirement: Text hierarchy and accent color

Console text SHALL use three steps of one neutral color and the weights 400 and 500 only. In a
table row only the first column SHALL use the first step; the other columns, filters, links and
secondary buttons SHALL use a lower one. Every step SHALL keep a contrast of at least 4.5:1 on
the surfaces it is used on, in both themes.

Accent colors SHALL appear only on quick links (the Panel de control's and the Agentes IA page's)
and on what is selected: the current workspace's tile and the chosen channel when creating an
agent. Channel icons in lists and tables SHALL be neutral.

#### Scenario: One lead per row

- **WHEN** an operator opens a list
- **THEN** each row's first column reads stronger than the rest of the row

#### Scenario: Only the selected channel has color

- **WHEN** an operator chooses a channel under "Nuevo agente"
- **THEN** only that channel's icon tile takes its accent color

### Requirement: Agent quick links

The Agentes IA page SHALL show a "Crear un agente" row above the list, also when the list is
empty, with one tile per channel in that channel's accent color. A tile SHALL open that channel's
create form directly, without the channel picker.

#### Scenario: Create an agent from its channel's tile

- **WHEN** an operator selects the "SMS" tile on the Agentes IA page
- **THEN** the SMS create form opens in the drawer, with no channel step

### Requirement: Agent forms open in a drawer

Creating or editing an agent SHALL open its form in the same drawer for every channel (Voz IA,
Voz pregrabada, SMS, WhatsApp and Correo). "Nuevo agente" SHALL first ask for the channel in a
dialog.

#### Scenario: Create an SMS agent

- **WHEN** an operator picks SMS under "Nuevo agente" and continues
- **THEN** the SMS form opens in the drawer

### Requirement: Sign-in pages use one centered card

Every sign-in page (sign in, sign up, contact verification, forgot password, reset
password and accept invitation) SHALL show one centered card that opens with the logo, on
Fonoster's pattern background in the dark theme and on the plain page background in the light theme.
There SHALL be no brand panel. A failed sign-in SHALL show one alert that names neither
field, since the API cannot tell which one is wrong.

#### Scenario: Sign-in pages show one card

- **WHEN** a user opens any sign-in page
- **THEN** it shows one centered card with the logo inside and no brand panel
- **AND** in the dark theme the page background is Fonoster's pattern

#### Scenario: Wrong password

- **WHEN** a user signs in with a wrong email or password
- **THEN** one alert says "No pudimos iniciar sesión" and "El correo o la contraseña no
  coinciden."

#### Scenario: Accepting an invitation while signed in

- **WHEN** a signed-in user accepts a workspace invitation
- **THEN** the console refreshes their session so they can enter the new workspace with
  their role, without signing in again

### Requirement: Contact verification after sign-up

After creating an account, the console SHALL take the user to a contact-verification
screen that sends a code to their email and accepts the code to confirm it. The screen
SHALL allow re-sending the code and SHALL let the user skip verification and continue
into the console (a soft gate). On verifying or skipping, the user SHALL continue into the
console landing on the workspaces hub.

#### Scenario: New account is taken to verification

- **WHEN** a user completes sign-up
- **THEN** they are taken to the contact-verification screen
- **AND** a verification code is sent to their email

#### Scenario: Entering the code completes verification

- **WHEN** the user enters the code from their email and submits
- **THEN** the contact is verified
- **AND** the user proceeds into the console, landing on the workspaces hub

#### Scenario: Code can be resent

- **WHEN** the user chooses "Reenviar código"
- **THEN** a new verification code is sent to their email

#### Scenario: Verification can be skipped

- **WHEN** the user chooses to skip verification
- **THEN** they continue into the console without verifying, landing on the workspaces hub

### Requirement: Workspace Danger Zone is owner-only

The Workspace Configuration page SHALL show a Danger Zone with a delete-workspace
action only to the workspace owner. Admins and members SHALL NOT see it.

#### Scenario: Owner sees the Danger Zone

- **WHEN** the workspace owner opens the configuration page
- **THEN** an "Eliminar espacio" Danger Zone card is shown

#### Scenario: Non-owner does not see the Danger Zone

- **WHEN** an admin or member opens the configuration page
- **THEN** no delete-workspace action is shown

### Requirement: Workspace deletion is type-to-confirm

Deleting a workspace SHALL require the owner to type the confirmation word `ELIMINAR`
before the destructive button is enabled. The dialog SHALL name the workspace being
deleted.

#### Scenario: Confirm button gates on the typed word

- **WHEN** the owner opens the delete dialog
- **THEN** the destructive button is disabled
- **AND** it becomes enabled only once the owner types `ELIMINAR`

#### Scenario: Deletion leaves the workspace

- **WHEN** the owner confirms deletion
- **THEN** the workspace is deleted
- **AND** the console leaves it, selecting another workspace or routing to the workspaces
  hub when none remain

### Requirement: Member row actions

The Members page SHALL provide a per-row actions menu. For a **pending** member it SHALL
offer resend-invitation and cancel-invitation actions; for an **active** member it SHALL
offer a remove action. Resend SHALL call the resend-invitation operation and cancel/remove
SHALL call the remove-member operation.

The portfolio list page SHALL likewise provide a per-row ellipsis (⋯) actions menu
replacing individual buttons. The menu SHALL contain: Sincronizar CSV, Editar, and
Eliminar. This establishes the ellipsis menu as the standard row-action pattern for
list pages in the console.

#### Scenario: Pending member can be resent or cancelled

- **WHEN** an owner/admin opens the actions menu on a pending member
- **THEN** the menu offers "Reenviar invitación" and "Cancelar invitación"
- **AND** resend sends the invitation email again

#### Scenario: Active member can be removed

- **WHEN** an owner/admin opens the actions menu on an active member
- **THEN** the menu offers "Quitar miembro"
- **AND** confirming removes the member from the workspace

#### Scenario: Portfolio row ellipsis menu

- **WHEN** an operator clicks ⋯ on a portfolio row
- **THEN** a floating menu offers Sincronizar CSV, Editar, and Eliminar

### Requirement: Destructive member actions are confirmed

Removing a member or cancelling an invitation SHALL require confirmation via a simple
confirm dialog before the operation runs.

#### Scenario: Confirmation precedes removal

- **WHEN** an owner/admin chooses Quitar miembro or Cancelar invitación
- **THEN** a confirm dialog is shown
- **AND** the operation runs only after the destructive action is confirmed

### Requirement: Invitations collect a required name

The invite form SHALL collect a member name, which is required, and SHALL prevent
submission without it (the apiserver and Identity require a name on invitation).

#### Scenario: Invite without a name is blocked

- **WHEN** an owner/admin submits the invite form without a name
- **THEN** submission is prevented with a validation message

### Requirement: Profile page

The console SHALL provide a Mi perfil page, reachable from the in-app user menu and from
the account menu on the workspaces hub, where a user can edit their name and phone and see
their email as read-only. Saving SHALL persist the changes and confirm success. The profile
page SHALL be reachable without an active workspace.

#### Scenario: User opens their profile from the menu

- **WHEN** a user selects "Mi perfil" from the user menu or the workspaces-hub account menu
- **THEN** the profile page opens with their name, email (read-only), and phone

#### Scenario: User edits and saves their profile

- **WHEN** a user changes their name or phone and saves
- **THEN** the change is persisted
- **AND** a success indication is shown

#### Scenario: Profile is reachable without a workspace

- **WHEN** a user who has no workspace opens their profile from the account menu
- **THEN** the profile page opens
- **AND** they are not redirected to the workspaces hub

### Requirement: Account deletion is type-to-confirm

The profile page SHALL offer an account-deletion Danger Zone whose destructive button is
enabled only after the user types `ELIMINAR`. On success the session SHALL be cleared and
the user returned to login.

#### Scenario: Confirm button gates on the typed word

- **WHEN** the user opens the delete-account dialog
- **THEN** the destructive button is disabled
- **AND** it becomes enabled only once the user types `ELIMINAR`

#### Scenario: Deleting the account ends the session

- **WHEN** the user confirms account deletion
- **THEN** the account is deleted
- **AND** the session is cleared and the user is returned to login

### Requirement: Workspace list shows cartera and member counts

The workspaces hub SHALL show the heading "Elige un espacio de trabajo", the number of
workspaces, a "Crear espacio" button that opens the create dialog, one list with a row per
workspace, and a hint that invitations arrive by email. Each row SHALL show the workspace's
initials, its name, a meta line with the number of carteras and members, and its ID with a
copy control; the row SHALL be one control that opens the workspace. While the list is
loading the hub SHALL show a loading state, not the empty state. A user with no workspaces
SHALL see "Crea tu primer espacio de trabajo" and one card ("Aún no tienes espacios") with
a "Crear espacio de trabajo" button, and no count, top button or invitation hint.

#### Scenario: Row renders name and meta line

- **WHEN** a user views the workspaces hub
- **THEN** each workspace row shows the workspace name
- **AND** a meta line of the form "N carteras · N miembros" is shown below it

#### Scenario: No workspaces

- **WHEN** a user with no workspaces views the hub
- **THEN** it shows "Aún no tienes espacios" and a "Crear espacio de trabajo" button

### Requirement: Post-authentication landing on the workspaces hub

After authenticating, the console SHALL take the user to the workspaces hub (served at
`/workspaces`) rather than directly into a workspace dashboard. The hub lists the user's
workspaces and offers workspace creation. Selecting a workspace SHALL enter that
workspace's dashboard. An authenticated user who has no workspaces SHALL also be routed to
the hub.

#### Scenario: Login lands on the workspaces hub

- **WHEN** a user logs in successfully
- **THEN** they are taken to the workspaces hub at `/workspaces`
- **AND** they are not dropped directly into a workspace dashboard

#### Scenario: Selecting a workspace enters it

- **WHEN** the user selects a workspace row on the hub
- **THEN** the console enters that workspace's dashboard

#### Scenario: Zero-workspace user is routed to the hub

- **WHEN** an authenticated user has no workspaces
- **THEN** the console routes them to the workspaces hub

### Requirement: Switching workspaces refreshes the current screen

The console SHALL refresh the currently mounted screen's data whenever the active workspace
changes, regardless of which control triggered the switch (the sidebar workspace switcher, or the
workspaces hub's select/create flows) and without requiring a manual reload or navigation.

#### Scenario: Switching via the sidebar switcher updates the dashboard in place

- **WHEN** a user switches the active workspace using the sidebar workspace switcher while viewing
  the dashboard
- **THEN** the dashboard immediately reflects the newly active workspace's data
- **AND** no data from the previously active workspace remains visible

#### Scenario: Creating or selecting a workspace from the hub also refreshes

- **WHEN** a user creates or selects a workspace from the workspaces hub
- **THEN** the workspace they land in shows that workspace's own data, not stale data left over
  from a previously active workspace

### Requirement: Workspaces hub account menu

The workspaces hub's top bar SHALL show the user's initials, name and email as a button
that opens an account menu, and a separate "Cerrar sesión" button. The menu lets the user
manage their account without first selecting or creating a workspace: it SHALL show the
user's name and email, and SHALL offer a link to the profile page, a language switcher,
and a log-out action. Logging out SHALL clear the session and return the user to login.

#### Scenario: Account menu opens from the name

- **WHEN** a user clicks their name on the workspaces hub
- **THEN** a menu opens showing their name and email
- **AND** options for Profile, language, and Log out

#### Scenario: User can log out from the hub

- **WHEN** the user selects Cerrar sesión from the account menu or the top bar
- **THEN** the session is cleared
- **AND** the user is returned to login

#### Scenario: User can switch language from the hub

- **WHEN** the user selects a different language in the account menu
- **THEN** the console applies that language

### Requirement: Component development in Storybook

The console SHALL include Storybook so reusable components can be developed and reviewed in isolation.

#### Scenario: Storybook builds

- **WHEN** the Storybook build script is executed for the `webapp` package
- **THEN** a static Storybook is produced without errors

### Requirement: Agent Templates section

The operator console SHALL have an "Agentes" page in the sidebar showing all agent
templates for the workspace. The list table SHALL show: name (with an archived badge on
archived templates), type (channel) badge, and row actions (Ver detalle, Editar,
Archivar/Restaurar, Eliminar). The list SHALL NOT show a creation-date column, a
collection-strategy column, a status column, or performance KPIs; archived templates are
revealed by a "Mostrar archivados" toggle. The page header SHALL surface example template
variables and a documentation link.

The detail page SHALL show: the template header with its channel badge, a type-specific
configuration summary, and a list of campaigns using this template. The detail page SHALL
NOT show a KPI strip. A synchronization indicator and a manual re-sync action SHALL be
shown ONLY for `VOICE_AI` templates (which sync to Fonoster); `VOICE_PRERECORDED` and the
text channels are managed locally and SHALL NOT show any sync indicator or action. In the
configuration summary, the agent's language SHALL be shown as its human-friendly label
(e.g. "Español"), not the raw language code.

#### Scenario: Agent template list shows channel without creation date

- **WHEN** an operator views the Agentes page
- **THEN** each row shows the template name and its channel badge — with no creation-date,
  collection-strategy, or performance-counter columns
- **AND** archived templates show an archived badge next to the name

#### Scenario: Sync indicator appears only for VOICE_AI

- **WHEN** an operator opens the detail page of a non-`VOICE_AI` template
  (`VOICE_PRERECORDED`, `SMS`, `EMAIL`, or `WHATSAPP`)
- **THEN** no synchronization indicator or re-sync action is shown
- **AND** for a `VOICE_AI` template, the synchronization indicator and re-sync action are shown

### Requirement: Campaign list page

The operator console SHALL have a "Campañas" page accessible from the sidebar. It
SHALL display all campaigns for the active workspace (excluding ARCHIVED by default)
in a sortable table. Each row SHALL show: name, agent template name, days of week (a
human-readable, localized label such as "Entre semana" or "Lun a Vie"), daily time
window (`startTime`–`endTime`), status badge, and a row-actions menu (⋯). The list
SHALL NOT show a creation-date column.

#### Scenario: Default view excludes ARCHIVED campaigns

- **WHEN** the operator navigates to the Campañas page
- **THEN** campaigns with status ARCHIVED are not shown
- **AND** a filter control allows filtering by status

#### Scenario: Row-actions menu offers contextual actions

- **WHEN** the operator clicks ⋯ on a campaign row
- **THEN** a dropdown appears with: Ver detalle, Editar, and Eliminar (destructive)
- **AND** if the campaign is PAUSED, an "Activar" option appears
- **AND** if the campaign is ACTIVE, a "Pausar" option appears instead
- **AND** if the campaign is not ARCHIVED, an "Archivar" option appears
- **AND** if the campaign is ARCHIVED, a "Restaurar" option appears instead

### Requirement: Create campaign modal

The "Nueva campaña" button SHALL open a modal collecting:

- Campaign name (required)
- Portfolio selection: multi-select from workspace portfolios (at least one required)
- Agent template: single select from workspace agent templates (shows name + type badge)
- Start date (required), end date (optional, must be after start date)
- Days of week (required, at least one): presented as seven individually selectable
  toggles (L M X J V S D) so any combination — e.g. Monday and Friday only — is possible
- Start time and end time (both required, HH:MM 24h)
- Max attempts per account (required), max attempts per day (required)

#### Scenario: Campaign created in PAUSED

- **WHEN** an operator submits the create form with valid inputs
- **THEN** the campaign appears in the list with status PAUSED
- **AND** the modal closes

### Requirement: Campaign detail page

Each campaign SHALL have a read-only detail page that shows the same configuration captured
at creation — no analytics or KPI strip. Its sections SHALL stack in one column, in this order:

- Header: name, status badge, channel, and status-change controls (a primary Activar/Pausar action
  plus an overflow menu offering Completar and Archivar)
- Summary card: the next run in the workspace's time zone, the days of the week, and the daily
  time window drawn over the 24 hours of the day. Attempt caps and start/end dates SHALL be on one
  line of label and value at the card's foot
- "Agente y carteras": the agent (with its channel) and each portfolio, each linking to its page
- "Cuándo espera o se detiene": the rules that make the engine wait or stop contacting an account

A campaign that will not run (paused, completed, or past its end date) SHALL show "Sin programar"
as its next run.

#### Scenario: Operator changes campaign status from the detail page

- **WHEN** an operator uses the status control on a campaign's detail page to activate or
  pause it
- **THEN** the new status is saved and reflected in the status badge
- **AND** only transitions valid for the current status are offered

#### Scenario: Operator opens the agent from a campaign

- **WHEN** an operator selects the agent in "Agente y carteras"
- **THEN** that agent's detail page opens

#### Scenario: A paused campaign has no next run

- **WHEN** an operator opens a paused campaign
- **THEN** the next run reads "Sin programar"

### Requirement: Manual outreach from a customer row

The portfolio accounts view SHALL offer a "Contactar manualmente" action in each customer
row's actions menu (the standard ⋯ row-actions menu, consistent with the campaigns and
agent-templates lists). Selecting it SHALL open a modal that lets the operator:

- select an **agent template** (required) — a manual contact dispatches that agent against
  this one customer; **no campaign is involved**,
- see the **channel** for the selected agent template,
- see a **channel-appropriate preview** of what will be sent (SMS/pre-recorded show the
  rendered message/script; Voz IA shows the rendered first message, or — when the Voz IA
  agent has no first message set — a muted placeholder indicating the agent will wait for
  the customer to start), and
- send, which dispatches the outreach and records it as a gestión with `campaignId` null and
  the chosen `agentTemplateId`.

A manual outreach SHALL NOT require or accept a campaign and SHALL NOT create or modify any
`CampaignAccountState` — keeping campaign account counts, attempt caps, and recovered-amount
attribution clean.

#### Scenario: Operator sends a manual outreach via an agent

- **WHEN** an operator opens the ⋯ menu on a customer row and chooses "Contactar manualmente"
- **THEN** a modal opens requiring the operator to select an agent template
- **AND** the channel for that agent template is shown
- **AND** a channel-appropriate preview rendered with the customer's data is shown
- **AND** on send, the outreach is dispatched and a confirmation is shown

#### Scenario: Voz IA without a first message shows a waiting placeholder

- **WHEN** the selected agent template is Voz IA and has no first message set
- **THEN** the preview shows a muted placeholder indicating the agent will wait for the
  customer to start, instead of a rendered first message

#### Scenario: Manual outreach is recorded as a campaign-less gestión

- **WHEN** a manual outreach dispatch succeeds
- **THEN** a gestión is recorded for that account with `campaignId` null and the chosen
  `agentTemplateId` so the contact appears in the account's outreach history
- **AND** no `CampaignAccountState` is created or modified

### Requirement: Payment Promises worklist

The operator console SHALL provide a **Payment Promises** section (replacing the former
"Objectives" section) that acts as a collector worklist across the active workspace. It
SHALL list payment promises with: account name, promised amount, due date, status, and days
until / past due, and SHALL clearly signal **DUE** promises (PENDING past their due date) as
needing attention. It SHALL show KPIs: total pending count, total amount pending, promises
due this week, and fulfillment rate (`MET / (MET + overdue-unresolved)`, excluding
`EXPIRED` and `CANCELLED`). All labels SHALL go through the i18n layer.

From the worklist an operator SHALL be able to **cancel** a promise (`CANCELLED`) or
**follow up** by selecting an agent template that is dispatched ad-hoc against the account
(no campaign attached). The worklist SHALL NOT offer to mark a promise paid: a promise
becomes `MET` only when a sync closes the account's episode as `CAUGHT_UP` or `PAID_OFF`.
`EXPIRED` promises SHALL
remain visible, flagged as no longer applicable (do-not-reach), and excluded from the
fulfillment rate.

#### Scenario: Promises are listed with DUE signaling and KPIs

- **WHEN** an operator navigates to the Payment Promises section
- **THEN** payment promises for the workspace are listed with account name, amount, due
  date, status, and days until/past due
- **AND** promises that are PENDING past their due date are signaled as DUE
- **AND** the KPI strip shows total pending, total amount pending, promises due this week,
  and fulfillment rate

#### Scenario: A promise met by the sync leaves the worklist

- **WHEN** a sync closes a DUE promise's account episode as `CAUGHT_UP` or `PAID_OFF`
- **THEN** its status becomes `MET` and it leaves the active worklist
- **AND** the worklist offers no action to mark a promise paid

#### Scenario: Operator follows up via an agent template

- **WHEN** an operator chooses to follow up on a DUE promise and selects an agent template
- **THEN** the template is dispatched against the account with no campaign attached
- **AND** the resulting follow-up gestión is linked to the promise

#### Scenario: Expired promises remain visible and do-not-reach

- **WHEN** a promise is `EXPIRED` (its account left the portfolio)
- **THEN** it remains visible on the worklist flagged as no longer applicable
- **AND** it is excluded from the fulfillment-rate KPI

### Requirement: Panel de control reads live workspace data

The Panel de control (home) SHALL show, in this order, the KPI row, "Accesos rápidos",
"Requiere atención" and "Progreso por cartera", with every figure from live workspace data
rather than mock constants. It SHALL NOT list recent gestiones; "Gestiones" does.

- "Accesos rápidos" SHALL link to four flows: "Nueva campaña" opens the campaign form, "Importar
  CSV" asks which cartera and opens its import (or offers to create a cartera when there is
  none), "Nuevo agente" opens the channel choice, and "Gestiones" opens that page.
- "Requiere atención" SHALL list only what is pending, each item linking to where it is resolved:
  overdue promises (pending, with the due date past), with their count and total amount; paused
  campaigns, with their count and names; and accounts without outstanding principal in the
  carteras whose collection rate can't be computed for that reason in the page's period. With
  nothing pending the section SHALL be absent.
- "Progreso por cartera" SHALL list the workspace's active carteras, each with what it
  collected in the page's period (its payments with and without gestión) and its collection
  rate, `collectionRate` from `recovery.summary`: the payments dated on the period's days with a
  known principal total over the cartera's average assigned principal, with two decimals in the
  workspace's number format. The bar SHALL stop at 100%; the number SHALL NOT. A visible
  caption SHALL state what the percentage measures.
- When only some of the period's days have a known principal total, the row SHALL add how many
  days the rate is based on ("Calculado con 28 de 31 días").
- When a cartera's average assigned principal is null or 0, its row SHALL show "—" and the
  collected amount, and a sentence instead of the bar: how many active accounts have no
  outstanding principal, or, when none lacks it, that the period has no principal data.
- While a cartera's figures load, or the custom range is invalid, its row SHALL show only the
  cartera's name.
- The KPI row SHALL show exactly four cards, in this order: "Saldo pendiente", "Recuperado",
  "Contacto" and "Promesas cumplidas".
- The "Saldo pendiente" KPI SHALL show the total outstanding balance of the active carteras,
  and beneath it how many active accounts owe it, computed as the sum of the active carteras'
  account counts ("por cobrar de 2 cuentas activas"; "por cobrar de 1 cuenta activa").
- The contact-rate KPI SHALL show the windowed, account-level contact rate as a percentage,
  with a period control **inside that card**. The control SHALL offer 24 hours, 7, 14 and 28
  days and SHALL default to 7 days, and changing it SHALL re-read the statistic for the new
  window. Beneath the percentage the card SHALL show the accounts reached, the accounts
  attempted, and the total sends in the window, so a small sample is legible as a small sample
  rather than as a collapse.

  Periods SHALL be spelled out ("7 días"), both in the collapsed control and in the open menu.
  Because that control shares its row with the card's label, and four cards share the page row,
  the card's label SHALL be the short form ("Contacto" / "Contact") rather than a full "contact
  rate" phrase — the percentage already establishes that it is a rate. Below roughly a 1280px
  viewport the two still compete and the label truncates; widening the row is tracked
  separately.

The period control SHALL NOT be placed in the page header. Only this KPI responds to it; a
header control would imply the whole panel does.

When the selected window contains no gestiones at all, the card SHALL render an explicit
no-sends state rather than a percentage. It SHALL NOT render `0%`, which is indistinguishable
from having attempted contact and reached nobody.

The other KPI cards SHALL be unaffected by the period control and SHALL retain their existing
semantics.

#### Scenario: A quick link opens its flow

- **WHEN** an operator clicks "Nueva campaña" in "Accesos rápidos"
- **THEN** Campañas opens with the campaign form open

#### Scenario: Pending items link to where they are resolved

- **WHEN** the workspace has two overdue promises
- **THEN** "Requiere atención" shows "2 promesas vencidas" with their total amount
- **AND** "Dar seguimiento" opens Promesas de pago filtered to the overdue ones

#### Scenario: Nothing is pending

- **WHEN** there are no overdue promises, paused campaigns or accounts without principal
- **THEN** the Panel de control has no "Requiere atención" section

#### Scenario: Pending balance names its accounts

- **WHEN** the active carteras hold two active accounts
- **THEN** "Saldo pendiente" shows their total balance and "por cobrar de 2 cuentas activas"
- **AND** with a single active account the line reads "por cobrar de 1 cuenta activa"

#### Scenario: Collection rate over the average principal

- **WHEN** a cartera's only active account owes 90,000 of principal and, in the period, paid
  6,000 with gestión and 3,000 without
- **THEN** its row shows "10.00%" and 9,000
- **AND** with no payments in the period it shows "0.00%"

#### Scenario: Collections above the average principal

- **WHEN** a cartera collected more than its average assigned principal
- **THEN** the number exceeds 100% and the bar is full

#### Scenario: Some days without a known principal

- **WHEN** a 31-day month has a principal total of 100,000 for 10 days and an unknown total
  after, with payments of 13,190 in the first 10 days and 26,810 after
- **THEN** the row shows "13.19%", 40,000 and "Calculado con 10 de 31 días"

#### Scenario: A cartera without principal shows no rate

- **WHEN** no day of the period has a known principal total and one active account has no
  `outstandingPrincipal`
- **THEN** the row shows "—", the collected amount and "Falta el capital pendiente de 1 cuenta
  activa", with no bar
- **AND** when every account has it, the sentence is "Sin datos de capital pendiente en el
  período"

#### Scenario: Figures still loading

- **WHEN** a cartera's figures for the period have not arrived
- **THEN** its row shows only its name, with no "—", percentage or sentence

#### Scenario: Contact rate defaults to a seven-day window

- **WHEN** an operator opens the Panel de control
- **THEN** the "Tasa de contacto" card shows the rate for the last 7 days
- **AND** its period control reads 7 days

#### Scenario: Changing the period re-reads only that card

- **WHEN** the operator changes the contact-rate card's period to 28 days
- **THEN** that card's percentage and counts are recomputed for the 28-day window
- **AND** the other KPI cards are unchanged

#### Scenario: A window with no sends is shown as empty, not as zero

- **WHEN** the selected window contains no gestiones for the workspace
- **THEN** the card shows a no-sends state instead of a percentage
- **AND** it does not display `0%`

### Requirement: Customer accounts table reserves the language field

The portfolio accounts (customer) table in the console SHALL NOT show a preferred-language
column. The `preferredLanguage` field SHALL remain on the account record as a reserved
field for future language-aware routing, but SHALL NOT be surfaced as a table column.

#### Scenario: Accounts table omits the language column

- **WHEN** an operator views a portfolio's customer accounts table
- **THEN** no preferred-language column is shown
- **AND** the `preferredLanguage` field remains stored on the account record

### Requirement: Gestiones list page

The operator console SHALL have a "Gestiones" page accessible from the sidebar that lists
recorded outreach attempts (`AccountContactLog`) for the active workspace in a table. Each
row SHALL show the account/customer identity, the channel, the **delivery**, the **outcome**,
and the contact timestamp, with a way to open the gestión detail.

The `ENTREGA` cell SHALL render the delivery state, with the failure reason appended after a
middot when `delivery` is `FAILED` (e.g. `Fallido · Sin respuesta`). The `RESULTADO` cell SHALL
render an em dash when `outcome` is null, which is the common case.

The table SHALL be filterable by channel, by delivery, and by outcome, as three independent
filters. A single filter mixing delivery states and outcomes SHALL NOT be offered.

The list SHALL NOT show an AI-summary column: `aiSummary` is null until an insight is
generated, so the column is empty for most rows.

The table presentation is restrained (monochrome channel indicator, plain-text outcome — no
coloured pills). All labels go through the i18n layer.

#### Scenario: Operator opens a gestión from the list

- **WHEN** the operator clicks a row in the Gestiones list
- **THEN** the Detalle de gestión screen for that contact log opens

#### Scenario: Delivery and outcome are visible per row

- **WHEN** the Gestiones list renders a recorded attempt
- **THEN** the row shows the channel, the delivery, and the outcome

#### Scenario: A failed delivery shows its reason in the list

- **WHEN** the list renders a gestión with `delivery` `FAILED` and `deliveryReason` `NO_ANSWER`
- **THEN** the `ENTREGA` cell reads `Fallido · Sin respuesta`

#### Scenario: A gestión with no outcome shows an em dash

- **WHEN** the list renders a gestión whose `outcome` is null
- **THEN** the `RESULTADO` cell reads `—`

#### Scenario: Delivery and outcome filter independently

- **WHEN** the operator filters by delivery `DELIVERED` and outcome `PAYMENT_PROMISE`
- **THEN** only gestións matching both are listed

### Requirement: Channel-aware Detalle de gestión

The operator console gestión detail SHALL adapt to the channel of the attempt and SHALL open
as a slide-over panel over the Gestiones list. It presents one of three detail shapes:

**One-way message (`SMS`, `VOICE_PRERECORDED`)** — the single message/script that was sent, the
delivery, the AI insight, and channel metadata. `SMS` SHALL NOT show a conversation transcript, a
`Camino` field, or a `Resultado` row — it has no inbound path at all. `VOICE_PRERECORDED` SHALL
NOT show a conversation transcript, but SHALL show `Camino` and `Resultado` whenever they are
non-null (its optional DTMF menu is this channel's one source of either — see
`account-contact-log`); both stay hidden, exactly as on `SMS`, when null. For pre-recorded it
SHALL additionally show the **call duration** (`durationSeconds`) and, whenever a recording
resolves (see `prerecorded-audio`), the **actual call recording** as an audio player — never a
synthesized re-narration of the script. The player is shown regardless of `delivery`, and is
replaced by an explicit unavailable state when no recording resolves. The script that was sent
SHALL still be shown as a separate, read-only element (it is a text record of what was sent, not
a claim that it plays back), and the copy SHALL NOT state or imply that the account holder heard
the message (e.g. "Llamada entregada · 0:22", never "el cliente escuchó el mensaje"). The AI
insight describes what was done (e.g. reminder sent) rather than the absence of a response.

**Threaded message (`EMAIL`, `WHATSAPP`)** — the ordered conversation thread (each message with
direction, sender, timestamp, body, and message id), the delivery, the path, the AI insight,
and channel metadata. It SHALL NOT show an audio player or a call transcript, but it SHALL
render the back-and-forth thread rather than a single "message that was sent".

**Voz IA (`VOICE_AI`)** — the recording, the transcript, the full AI analysis (sentiment, debt
reason, result, next step), and — when the gestión `outcome` is a payment commitment — the
linked `PaymentPromise`. When AI insights are enabled, generation is `onDemand`, and a Voz IA
gestión has a transcript but no analysis yet, opening the detail SHALL request analysis, show a
generating state, and then display the persisted analysis; when AI insights are disabled the
analysis section SHALL show a pending state and no analysis is requested.

#### Scenario: SMS gestión shows the sent message and delivery, no transcript

- **WHEN** the operator opens an SMS gestión
- **THEN** the sent message, its delivery, the AI insight, and channel metadata are shown
- **AND** no audio player or conversation transcript is shown
- **AND** no `Camino` field and no `Resultado` row are shown

#### Scenario: Pre-recorded gestión shows delivery, duration, its call recording, and the sent script

- **WHEN** the operator opens a `VOICE_PRERECORDED` gestión whose call was answered, whose
  `path`/`outcome` are both null (no DTMF menu configured, or the caller pressed
  nothing/an unrecognized digit), and whose recording resolves
- **THEN** the delivery ("Entregado") and the call duration are shown
- **AND** an audio player plays the actual call recording
- **AND** the script that was sent is shown as a separate, read-only element from the
  call recording
- **AND** no copy states or implies the account holder heard the message
- **AND** no conversation transcript is shown
- **AND** no `Camino` field and no `Resultado` row are shown

#### Scenario: Pre-recorded gestión with a repeat press shows a Camino field

- **WHEN** the operator opens a `VOICE_PRERECORDED` gestión whose `path` is `ENGAGED` and
  `outcome` is null (the caller pressed the repeat digit but not the opt-out digit)
- **THEN** the delivery, duration, recording player, and sent script render exactly as any
  other pre-recorded gestión
- **AND** a `Camino` field is additionally shown, reading `Despachado → Recibido`
- **AND** no `Resultado` row is shown

#### Scenario: Pre-recorded gestión with an opt-out shows Camino and Resultado

- **WHEN** the operator opens a `VOICE_PRERECORDED` gestión whose `outcome` is `OPT_OUT`
- **THEN** the delivery, duration, recording player, and sent script render exactly as any
  other pre-recorded gestión
- **AND** both a `Camino` field (`ENGAGED`) and a `Resultado` row (the opt-out value) are shown

#### Scenario: Email gestión shows its thread, not a single sent message

- **WHEN** the operator opens an `EMAIL` gestión that has inbound and outbound messages
- **THEN** the ordered conversation thread is rendered
- **AND** no audio player or call transcript is shown

#### Scenario: Voz IA gestión shows audio, transcript, and analysis

- **WHEN** the operator opens a Voz IA gestión that has a recording and transcript
- **THEN** the audio player and transcript are shown alongside the full AI analysis and,
  when `outcome` is a payment commitment, the linked `PaymentPromise`

#### Scenario: Voz IA analysis is generated on first open when missing

- **WHEN** AI insights are enabled (generation `onDemand`) and the operator opens a Voz IA
  gestión that has a transcript but no analysis yet
- **THEN** the panel shows a generating state, the analysis is produced from the transcript
  and persisted, and the analysis is then displayed
- **AND** opening the same gestión again shows the persisted analysis without regenerating

#### Scenario: Analysis stays pending when AI insights are disabled

- **WHEN** the operator opens a Voz IA gestión with a transcript but no analysis and AI
  insights are disabled
- **THEN** the analysis section shows a pending state and no LLM request is made

### Requirement: Gestión detail shows delivery, path, and outcome as distinct fields

The gestión detail SHALL present the three axes as three distinct pieces of the panel, never
merged into one field:

- **`Entrega`** — a metadata field present on **every** gestión regardless of channel, rendering
  the delivery state as a single value: `Despachado`, `Entregado`, or `Fallido`. When `delivery`
  is `FAILED`, the `deliveryReason` SHALL be appended after a middot (e.g.
  `Fallido · Sin respuesta`). It SHALL NOT be a stepper component and SHALL carry no coloured
  pills.
- **`Camino`** — a metadata field shown only on channels that can observe an interaction
  (`VOICE_AI`, `EMAIL`, `WHATSAPP`, and `VOICE_PRERECORDED` when its DTMF menu produced one —
  see `account-contact-log`), rendering an ordered, arrow-joined (`→`) progression of the
  stages the interaction actually reached. Stages not reached are omitted. For threaded channels
  the progression SHALL show **at most one full cycle** and SHALL NOT repeat per message, so a
  long thread does not produce an unbounded string. `SMS` never shows `Camino` — it has no
  inbound path at all.
- **`Resultado`** — a standalone row in the panel body, **not** nested inside the AI-insights
  section, so it is shown whether or not an AI summary exists. It SHALL be rendered only when
  `outcome` is non-null.

When `outcome` is `PAYMENT_PROMISE`, the `Resultado` row is the payment-promise rendering:
the linked promise's amount and due date are shown in that row's area. A separate promise card
duplicating the same information SHALL NOT be shown.

All stage and value labels go through the i18n layer.

#### Scenario: Delivery is present on every channel

- **WHEN** the operator opens a gestión on any channel
- **THEN** an `Entrega` field is shown with one of `Despachado`, `Entregado`, or `Fallido`

#### Scenario: A failed delivery shows its reason inline

- **WHEN** the operator opens a gestión with `delivery` `FAILED` and `deliveryReason` `NO_ANSWER`
- **THEN** the `Entrega` field reads `Fallido · Sin respuesta`

#### Scenario: Path renders as an arrow progression

- **WHEN** the operator opens a `VOICE_AI` gestión whose call was answered and engaged
- **THEN** the `Camino` field reads `Despachado → Conversación`

#### Scenario: Path is always absent on SMS

- **WHEN** the operator opens an `SMS` gestión
- **THEN** no `Camino` field is shown

#### Scenario: Path is absent on a pre-recorded gestión with no DTMF engagement

- **WHEN** the operator opens a `VOICE_PRERECORDED` gestión whose `path` is null (no menu
  configured, or the caller pressed nothing/an unrecognized digit)
- **THEN** no `Camino` field is shown

#### Scenario: Outcome is shown without an AI summary

- **WHEN** the operator opens a gestión that has an `outcome` but no `aiSummary`
- **THEN** the `Resultado` row is still shown

#### Scenario: Outcome is hidden when null

- **WHEN** the operator opens a gestión whose `outcome` is null
- **THEN** no `Resultado` row is shown

#### Scenario: A payment promise is shown once, not twice

- **WHEN** the operator opens a gestión whose `outcome` is `PAYMENT_PROMISE`
- **THEN** the promise's amount and due date are shown in the `Resultado` row
- **AND** no separate duplicate promise card is shown

#### Scenario: Threaded channel shows a single bounded cycle

- **WHEN** the operator opens a `WHATSAPP` gestión whose thread has multiple back-and-forth
  messages
- **THEN** the `Camino` field shows at most one cycle and does not repeat stages per message

### Requirement: Workspace settings — currency and timezone

The "Configuración del espacio" page SHALL let an operator view and edit the active
workspace's **currency** (`USD` | `DOP`) and **timezone** (IANA zone). Values are read and
saved through the workspace settings operation; all labels go through the i18n layer. The
portfolio create/edit form SHALL NOT offer a currency field — currency is set here, once,
for the whole workspace.

#### Scenario: Operator edits workspace currency and timezone

- **WHEN** an operator opens "Configuración del espacio" and saves a currency and timezone
- **THEN** the workspace settings are updated
- **AND** money across the console (dashboard, portfolios, payment promises) is formatted in
  the chosen currency

#### Scenario: Portfolio form has no currency field

- **WHEN** an operator creates or edits a portfolio
- **THEN** the form does not present a currency selector

### Requirement: Workspace creation collects currency and timezone

The workspace-creation form on the workspaces hub SHALL collect the new workspace's
**currency** (`USD` | `DOP`) and **timezone** (IANA zone) in addition to its name, and SHALL
submit them so the workspace's settings are configured at creation. All labels go through
the i18n layer.

#### Scenario: Operator sets currency and timezone when creating a workspace

- **WHEN** an operator fills the workspace-creation form with a name, currency, and timezone and submits
- **THEN** the workspace is created with those settings
- **AND** money and campaign wall-clock interpretation use them immediately, without a separate visit to Configuración del espacio

### Requirement: Workspace accessKeyId is visible and copyable

The console SHALL display each workspace's `accessKeyId` to the operator and SHALL provide
a one-click affordance to copy it to the clipboard, so operators can use it for SDK and API
integration (the `x-workspace` header and `useWorkspace(accessKeyId)`). The `accessKeyId`
SHALL be shown on the workspace hub's rows and on the dashboard for the active workspace.
The displayed value SHALL be the `accessKeyId` already present on the workspace payload; no
secret is exposed. All labels and copy-confirmation text SHALL resolve through the i18n
layer.

#### Scenario: accessKeyId shown on each workspace row

- **WHEN** the operator views the workspace hub at `/workspaces`
- **THEN** each workspace row displays that workspace's `accessKeyId`

#### Scenario: Copy accessKeyId from a workspace row

- **WHEN** the operator activates the copy affordance on a workspace row
- **THEN** that workspace's `accessKeyId` is written to the clipboard
- **AND** a transient confirmation is shown
- **AND** activating the copy affordance does not select/switch into that workspace

#### Scenario: Active workspace accessKeyId shown on the dashboard

- **WHEN** the operator views the Panel de control with an active workspace selected
- **THEN** the dashboard displays the active workspace's `accessKeyId` in a small area near the page header with a copy affordance

#### Scenario: Copy accessKeyId from the dashboard

- **WHEN** the operator activates the copy affordance on the dashboard
- **THEN** the active workspace's `accessKeyId` is written to the clipboard
- **AND** a transient confirmation is shown

### Requirement: Portfolio account detail dialog

Clicking a row in a portfolio's accounts table, or "Ver cuenta" in its menu, SHALL open a drawer showing the
outstanding balance, days past due, missed installments, last payment, last gestión, installment
terms when the client sent them, phone and email, and a collapsed "Ver metadata" section. A missing
last payment or gestión SHALL say so. Expanding "Ver metadata" SHALL reveal the account record as a
formatted JSON tree, except the balance, days past due, phone and email. The summary SHALL remain
visible whether or not "Ver metadata" is expanded.

The drawer's footer SHALL offer "Editar contacto" and "Contactar", which close it and open the same
overlays as the row's menu.

#### Scenario: Operator opens the basic account detail view

- **WHEN** an operator clicks an account row, or "Ver cuenta" in its menu
- **THEN** a drawer opens showing the account's balance, days past due, missed installments, last
  payment, last gestión, phone, and email
- **AND** the "Ver metadata" section is present but collapsed

#### Scenario: Operator expands the full record

- **WHEN** an operator clicks "Ver metadata" in the account detail drawer
- **THEN** the remaining fields of the account record are shown as a JSON tree
- **AND** the summary remains visible above it

#### Scenario: Newly added account fields are visible without an app change

- **WHEN** the account record gains a new field not covered by the summary
- **THEN** that field appears under "Ver metadata" once expanded, without requiring the
  drawer's summary to be updated

#### Scenario: Operator contacts the person from the drawer

- **WHEN** an operator clicks "Contactar" in the drawer
- **THEN** the drawer closes and the manual contact dialog opens for that account

### Requirement: Portfolio list shows last synced time

The portfolio list page SHALL show a "last synced" column indicating the timestamp of the most recent completed CSV sync for each portfolio, formatted per the console's active locale.

#### Scenario: Portfolio has been synced

- **WHEN** an operator views the portfolio list
- **AND** a portfolio's `lastSyncedAt` is set
- **THEN** that portfolio's row shows the localized date/time of `lastSyncedAt`

#### Scenario: Portfolio has never been synced

- **WHEN** an operator views the portfolio list
- **AND** a portfolio's `lastSyncedAt` is `null`
- **THEN** that portfolio's row shows a localized "Never synced" placeholder instead of a date

### Requirement: Portfolio account search

The search box in a portfolio's detail page SHALL search the whole portfolio on the server. Typing
SHALL be debounced and SHALL return to the first page. The count, range and pager SHALL follow the
search, while the header keeps the portfolio's totals. The previous rows SHALL stay while a search
loads.

#### Scenario: Search from another page

- **WHEN** the operator is on page 2 and searches a name that three accounts have
- **THEN** exactly those three show, with "3 cuentas" and "Mostrando 1–3 de 3 cuentas"

#### Scenario: Nothing matches

- **WHEN** a search succeeds without a match
- **THEN** "Ninguna cuenta coincide con “LN-99999”." and "0 cuentas" show

#### Scenario: The accounts can't be loaded

- **WHEN** the request fails
- **THEN** "No se pudieron cargar las cuentas." shows with a Reintentar button

### Requirement: Edit an account's contact

"Editar contacto" in an account's row menu SHALL open a drawer with the name, phone and email, and
the balance and days past due as read-only. Saving SHALL send only the fields that changed, an
emptied phone or email as `null`, and SHALL close without a request when nothing changed.

#### Scenario: Invalid phone

- **WHEN** the operator saves an invalid phone
- **THEN** the error shows under Teléfono and nothing is sent

#### Scenario: The save fails

- **WHEN** the request fails
- **THEN** the drawer stays open with what the operator typed and a translated message

### Requirement: Remove an account from its portfolio

"Quitar de la cartera" in an account's row menu SHALL open a dialog that asks for a reason: Al día,
Saldada, Castigada or Otro motivo, none preselected, with the confirm button disabled until one is
chosen. Al día and Saldada SHALL also ask for the installments paid and the amount of each, prefilled
from the account, and SHALL show the payment that will be recorded. Confirming SHALL send one
`portfolios.sync` call with `missingAccounts: KEEP`, the account's entry with the chosen status and,
for Al día and Saldada, the payment. A paid removal SHALL NOT be confirmable until the workspace's
timezone has loaded.

#### Scenario: Removed as Al día

- **WHEN** the operator removes an account that is ticked for bulk contact as Al día
- **THEN** without a reload the account leaves the list, the bulk selection and the header totals
- **AND** the header's last sync time doesn't change

#### Scenario: No installments or amount

- **WHEN** the operator confirms Al día or Saldada with an empty or zero value, or a fraction of an
  installment
- **THEN** the error shows under its field and nothing is removed

#### Scenario: The removal fails

- **WHEN** the request fails
- **THEN** the dialog stays open with what the operator entered and a translated message

### Requirement: Row menus stay on screen

A row's actions menu SHALL open upward when there is no room for it below.

#### Scenario: Last row of the page

- **WHEN** the operator opens the menu of a row at the bottom of the window
- **THEN** every action in it can be reached

### Requirement: Manual contact only reaches accounts in the portfolio

Manual and bulk contact SHALL NOT reach an account that has left its portfolio. The apiserver SHALL
reject the dispatch with `CONFLICT` before calling any provider and SHALL record no gestión.

#### Scenario: One account

- **WHEN** an operator contacts an account that left the portfolio after the page loaded
- **THEN** nothing is sent and the dialog stays open with "Esta cuenta ya no está en la cartera."

#### Scenario: Several accounts

- **WHEN** one of the accounts in a bulk contact has left the portfolio
- **THEN** that account is skipped and the rest are contacted

#### Scenario: None is left

- **WHEN** every account in a bulk contact has left the portfolio
- **THEN** the dialog stays open with "Esta cuenta ya no está en la cartera."

### Requirement: Agent detail page

An agent's detail page SHALL stack its sections in one column, what changes least first: a summary
card with the message the person receives (and the voice, for voice channels) and the small settings
on one line at its foot; "Instrucciones", when the agent has a prompt; the keys a person can press,
for a pre-recorded agent with a key menu; and the campaigns that use the agent, each linking to its
page. A prompt longer than the box SHALL be cut, with "Ver todo" to show it whole.

For SMS and pre-recorded agents, "Vista previa" SHALL show the rendered message above the sample
account's fields.

#### Scenario: A long prompt is cut

- **WHEN** an operator opens an agent whose prompt does not fit the box
- **THEN** the prompt is cut and "Ver todo" is shown
- **AND** selecting it shows the whole prompt

#### Scenario: A short prompt shows whole

- **WHEN** an operator opens an agent whose prompt fits the box
- **THEN** the whole prompt is shown, with no "Ver todo"
