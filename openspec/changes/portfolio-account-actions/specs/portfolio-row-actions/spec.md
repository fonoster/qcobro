## MODIFIED Requirements

### Requirement: Recovered amount is system-computed, not manually entered

A portfolio's recovered amount (Recuperado) SHALL come only from the `Recovery` rows a sync
records (installments × `termsAmount`), read through `recovery.summary` for a period. A
portfolio SHALL store no recovered-amount field, and no form SHALL let the operator enter or
override a portfolio's recovered amount. The dialog that removes one account as Al día or Saldada
SHALL take the installments paid and the amount of each, which the sync records as a `Recovery`.

#### Scenario: Edit modal does not expose recovered amount

- **WHEN** an operator opens the edit portfolio modal
- **THEN** no recovered amount input field is visible

#### Scenario: Recovered amount comes from the sync

- **WHEN** a sync records a `Recovery` for one of the portfolio's accounts
- **THEN** `recovery.summary` for a period that includes it counts that recovery's amount
- **AND** the operator cannot override this computed value

#### Scenario: Removing an account as paid records a recovery

- **WHEN** an operator removes an account as Al día with 3 installments of 4,200
- **THEN** one `Recovery` of 12,600 is recorded for that account
