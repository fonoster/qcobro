## MODIFIED Requirements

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

### Requirement: Portfolio account detail dialog

The "Ver cuenta" action on a row in a portfolio's accounts table SHALL open a drawer showing the
outstanding balance, days past due, missed installments, last payment, last gestión, installment
terms when the client sent them, phone and email, and a collapsed "Ver metadata" section. A missing
last payment or gestión SHALL say so. Expanding "Ver metadata" SHALL reveal the account record as a
formatted JSON tree, except the balance, days past due, phone and email. The summary SHALL remain
visible whether or not "Ver metadata" is expanded.

The drawer's footer SHALL offer "Editar contacto" and "Contactar", which close it and open the same
overlays as the row's menu.

#### Scenario: Operator opens the basic account detail view

- **WHEN** an operator clicks "Ver cuenta" on an account row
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

## ADDED Requirements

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
