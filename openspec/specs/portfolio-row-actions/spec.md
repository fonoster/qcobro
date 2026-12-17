# portfolio-row-actions Specification

## Purpose

TBD - created by archiving change portfolio-status-and-actions. Update Purpose after archive.

## Requirements

### Requirement: Portfolio archived state is a single timestamp

A portfolio SHALL NOT carry a multi-valued status enum. Instead it has an optional
`archivedAt` timestamp: when unset the portfolio is **active**, when set the portfolio is
**archived** (closed and hidden from default views). There is no `PAUSED` or `CLOSED`
state. Archiving and restoring are toggles, not status selections.

#### Scenario: Portfolio can be archived

- **WHEN** an operator archives a portfolio from its row actions
- **THEN** the portfolio's `archivedAt` is set to the current time
- **AND** the portfolio is hidden from the default list view

#### Scenario: Portfolio can be restored

- **WHEN** an operator restores an archived portfolio
- **THEN** the portfolio's `archivedAt` is cleared
- **AND** the portfolio reappears in the default list view

#### Scenario: Edit modal exposes no status control

- **WHEN** an operator opens the edit portfolio modal
- **THEN** no status selector is shown; only the name is editable

### Requirement: Portfolio list default excludes archived

The portfolio list SHALL default to showing only active (non-archived) portfolios.
Archived portfolios SHALL only appear when the operator opts in via a "Mostrar
archivadas" toggle.

#### Scenario: Default view omits archived

- **WHEN** the portfolio list is loaded with the toggle off
- **THEN** only portfolios with no `archivedAt` are returned
- **AND** archived portfolios are not included in the results

#### Scenario: Toggle can reveal archived portfolios

- **WHEN** the operator enables the "Mostrar archivadas" toggle
- **THEN** archived portfolios are included alongside active ones

### Requirement: Portfolio row actions ellipsis menu

Each row in the portfolio list SHALL show a single ellipsis (⋯) button instead of
individual action buttons. Clicking it SHALL open a floating dropdown menu with the
actions: Sincronizar CSV, Editar, Archivar (or Restaurar when the portfolio is already
archived), and Eliminar. Eliminar SHALL require a confirmation dialog before executing.

#### Scenario: Ellipsis menu opens on click

- **WHEN** an operator clicks the ⋯ button on a portfolio row
- **THEN** a floating dropdown appears with options: Sincronizar CSV, Editar, Archivar/Restaurar, Eliminar

#### Scenario: Sincronizar CSV opens the sync modal

- **WHEN** the operator selects Sincronizar CSV from the menu
- **THEN** the CSV sync modal opens for that portfolio

#### Scenario: Editar opens the edit modal

- **WHEN** the operator selects Editar from the menu
- **THEN** the edit portfolio modal opens pre-filled with the portfolio's current values

#### Scenario: Eliminar requires confirmation

- **WHEN** the operator selects Eliminar from the menu
- **THEN** a confirmation dialog is shown before the portfolio is deleted

#### Scenario: Menu closes when clicking outside

- **WHEN** a dropdown menu is open and the operator clicks elsewhere on the page
- **THEN** the menu closes without taking any action

### Requirement: Recovered amount is system-computed, not manually entered

A portfolio's recovered amount (Recuperado) SHALL come only from its stored payments, by their
calendar date, read through `recovery.summary` for a period. Lower balances or installments, the
last payment an account reports and exits SHALL NOT add to it. A portfolio SHALL store no
recovered-amount field, and no form SHALL let the operator enter or override a portfolio's
recovered amount. The dialog that removes one account as Al día or Saldada SHALL take the
installments paid and the amount of each, and send their product as one payment dated today in the
workspace's timezone. Its `paymentId` SHALL be `console-<uuid>`, new each time the dialog opens and
the same when the operator retries a failed removal.

#### Scenario: Edit modal does not expose recovered amount

- **WHEN** an operator opens the edit portfolio modal
- **THEN** no recovered amount input field is visible

#### Scenario: Recovered amount comes from the payments

- **WHEN** a sync stores a payment of 1,000 dated October 31 and one of 500 dated November 1
- **THEN** `recovery.summary` counts 1,000 in October and 500 in November
- **AND** the operator cannot override this computed value

#### Scenario: Nothing but a payment adds money

- **WHEN** a sync lowers an account's balance and `missedInstallments`, changes its last payment, or
  reports its exit as `PAID_OFF`, and sends no payment
- **THEN** the recovered amount does not change

#### Scenario: Removing an account as paid records its payment

- **WHEN** an operator removes an account as Al día with 3 installments of 4,200
- **THEN** the account is archived and one payment of 12,600 dated today is stored for it

#### Scenario: Two removals on the same day keep both payments

- **WHEN** an operator removes as Al día two accounts with the same `externalId` in two portfolios, or
  one account that was imported again after its first removal, all on the same day
- **THEN** every payment is stored

#### Scenario: Removing an account for another reason records no payment

- **WHEN** an operator removes an account as Castigada or Otro motivo
- **THEN** the account is archived and no payment is stored

### Requirement: Delete action removed from edit modal

The EditPortfolioModal SHALL NOT contain a delete action. Deletion is only accessible
through the ellipsis menu on the portfolio list row.

#### Scenario: Edit modal has no delete button

- **WHEN** an operator opens the edit portfolio modal
- **THEN** no delete or danger-zone button is visible within the modal
