## MODIFIED Requirements

### Requirement: Portfolio account listing

The apiserver SHALL expose a paginated listing of accounts within a portfolio. The listing SHALL be scoped to the caller's workspace (the portfolio itself enforces this). Results SHALL be ordered by full name ascending, then by id.

The listing SHALL accept an optional `search` text, trimmed; a missing or empty one means no filter.
With it, only active accounts whose `fullName` or `externalId` contains the text, ignoring case and
accents, SHALL be returned, and the total SHALL count the matches. `phone` SHALL be matched by its
digits, and only when the whole text is made of phone characters (digits, spaces, `+ - ( ) .`).

#### Scenario: Operator browses accounts in a portfolio

- **WHEN** an authenticated operator requests the account list for a portfolio with optional `limit` and `offset` parameters
- **THEN** up to `limit` accounts are returned (default 50) along with the total count
- **AND** accounts are ordered alphabetically by full name

#### Scenario: Pagination returns correct slice

- **WHEN** a portfolio has 120 accounts and the operator requests offset 50 with limit 50
- **THEN** accounts 51–100 are returned
- **AND** the total count reports 120

#### Scenario: Search covers the whole portfolio

- **WHEN** an operator searches "perez" in a portfolio where "Ana Pérez" would be on the second page
- **THEN** "Ana Pérez" is returned
- **AND** the total is the number of matches
- **AND** no archived account and no account of another portfolio is returned

#### Scenario: A phone is matched by its digits

- **WHEN** an operator searches "809 555 0123"
- **THEN** the account whose phone is `+18095550123` is returned

#### Scenario: Digits inside an id don't match phones

- **WHEN** an operator searches "LN-1"
- **THEN** no account is returned for having a 1 in its phone

### Requirement: CSV import with configurable sync mode

The apiserver SHALL accept a batch of account rows and a sync mode, then upsert the accounts into the portfolio within a single transaction. The three supported modes are:

- **APPEND_ONLY**: Insert rows whose `loan_id` does not yet exist in the portfolio. Existing accounts are untouched.
- **UPDATE_EXISTING**: Insert new rows and update all fields of accounts whose `loan_id` already exists, except hand-corrected contact fields (see "A sync keeps contact corrections until the file changes"). No deletions.
- **REPLACE**: Insert new rows, update existing rows as UPDATE_EXISTING does, and delete any account whose `loan_id` is present in the portfolio but absent from the incoming batch.

After mutating account rows the transaction SHALL recompute and persist `accountCount` and `totalOutstandingBalance` on the parent portfolio, and, when the batch has rows or the mode is REPLACE, SHALL stamp the portfolio's `lastSyncedAt` with the completion time.

#### Scenario: APPEND_ONLY adds new accounts without touching existing ones

- **WHEN** an operator syncs with mode APPEND_ONLY and the batch contains rows with both new and existing loan_ids
- **THEN** rows with new loan_ids are inserted
- **AND** rows with existing loan_ids are skipped (no field updates)
- **AND** the portfolio's account count increases by the number of new rows

#### Scenario: UPDATE_EXISTING updates existing accounts and inserts new ones

- **WHEN** an operator syncs with mode UPDATE_EXISTING and the batch contains rows with both new and existing loan_ids
- **THEN** rows with new loan_ids are inserted
- **AND** rows with existing loan_ids have all their fields updated to the incoming values, except hand-corrected contact fields whose correction stays
- **AND** accounts whose loan_id is absent from the batch remain unchanged

#### Scenario: REPLACE performs a full refresh with soft-archiving

- **WHEN** an operator syncs with mode REPLACE and the batch contains a set of loan_ids that partially overlaps the current portfolio
- **THEN** new loan_ids are inserted
- **AND** matching loan_ids are updated
- **AND** accounts whose loan_id is in the portfolio but absent from the batch are soft-archived (their `archivedAt` is set to the current timestamp)
- **AND** the active account count equals exactly the number of rows in the batch
- **AND** archived accounts are retained in the database and do not appear in account listings or aggregate stats

#### Scenario: A previously archived account is re-imported

- **WHEN** a loan_id that was previously soft-archived appears in a new sync batch
- **THEN** the account is un-archived (`archivedAt` is cleared) and its fields are updated to the incoming values
- **AND** the account is treated as active again and included in listings and stats

#### Scenario: Sync result reports mutation counts

- **WHEN** a sync completes successfully
- **THEN** the response includes the count of created, updated, and archived accounts
- **AND** the total active account count in the portfolio after the operation
- **AND** the portfolio's `lastSyncedAt` is updated to the completion time when the batch has rows or the mode is REPLACE

#### Scenario: Sync runs atomically

- **WHEN** an error occurs mid-sync (e.g., a constraint violation on one row)
- **THEN** the entire operation is rolled back
- **AND** the portfolio's accounts, aggregate stats, and `lastSyncedAt` remain unchanged from before the sync

### Requirement: Account data fields

Each `PortfolioAccount` record SHALL carry the following fields derived from the CSV. Optional fields are omitted when the CSV cell is empty.

| CSV column            | Field                | Required | Type                                                                   |
| --------------------- | -------------------- | -------- | ---------------------------------------------------------------------- |
| `loan_id`             | `externalId`         | yes      | string                                                                 |
| `full_name`           | `fullName`           | yes      | string                                                                 |
| `phone_number`        | `phone`              |          | string, normalized to E.164 at write time (see below)                  |
| `email`               | `email`              |          | string                                                                 |
| `preferred_language`  | `preferredLanguage`  |          | string (BCP-47, e.g. `es-DO`)                                          |
| `best_time_to_call`   | `bestTimeToCall`     |          | string                                                                 |
| `customer_segment`    | `customerSegment`    |          | string                                                                 |
| `principal_amount`    | `principalAmount`    |          | decimal                                                                |
| `terms_amount`        | `termsAmount`        |          | decimal                                                                |
| `terms_frequency`     | `termsFrequency`     |          | string                                                                 |
| `terms_length`        | `termsLength`        |          | integer                                                                |
| `outstanding_balance` | `outstandingBalance` | yes      | decimal                                                                |
| `days_past_due`       | `daysPastDue`        |          | integer                                                                |
| `missed_installments` | `missedInstallments` |          | integer                                                                |
| `last_payment_date`   | `lastPaymentDate`    |          | ISO date                                                               |
| `last_payment_amount` | `lastPaymentAmount`  |          | decimal                                                                |
| `negotiation_options` | `negotiationOptions` |          | JSON string — array of `{terms_amount, terms_frequency, terms_length}` |

`fullName`, `phone` and `email` can also be corrected by hand (see "Account contact correction").

`phone`, when present on a row, SHALL be normalized to E.164 (e.g. `+18091234567`) before being
written to `PortfolioAccount.phone`. A row whose `phone_number` cell cannot be parsed as a valid
international phone number SHALL fail import validation for the **entire batch** — no rows from
that sync call are written — consistent with how every other invalid field on a row (e.g. a
negative `outstanding_balance`) already fails the whole batch rather than silently persisting bad
data or skipping just that row.

#### Scenario: All fields round-trip through CSV import

- **WHEN** an operator imports a CSV row containing values for every column
- **THEN** the stored `PortfolioAccount` record contains all those values
- **AND** a subsequent account listing returns them unchanged

#### Scenario: Optional fields absent from CSV are stored as null

- **WHEN** an operator imports a CSV row with empty optional cells
- **THEN** those fields are stored as null on the account record
- **AND** no validation error is raised for missing optional fields

#### Scenario: Phone number is normalized to E.164 at import

- **WHEN** an operator imports a CSV row whose `phone_number` cell is `"1 (809) 123-4567"` (a
  national number with country calling code but non-canonical formatting) or already in E.164 form
  with extra whitespace
- **THEN** the stored `PortfolioAccount.phone` is the canonical E.164 form (e.g. `+18091234567`)

#### Scenario: Unparseable phone number fails the whole import

- **WHEN** a CSV sync call includes any row whose non-empty `phone_number` cell cannot be parsed as
  a valid international phone number
- **THEN** the sync call fails with a validation error identifying the offending row and field
- **AND** no rows from that sync call are written to the database, including otherwise-valid rows

## ADDED Requirements

### Requirement: Account contact correction

The apiserver SHALL let an operator correct one active account's `fullName`, `phone` or `email`,
identified by portfolio and `externalId`. An omitted field SHALL stay unchanged and `null` SHALL
clear `phone` or `email`. `phone` SHALL be validated and stored in E.164. A correction SHALL NOT
change any other field, the account's `lastSyncedAt`, or its exits and recoveries.

#### Scenario: Phone is corrected

- **WHEN** an operator corrects an account's phone to "+1 (809) 555-0123"
- **THEN** `+18095550123` is stored
- **AND** the other fields, `lastSyncedAt` and the recoveries are unchanged

#### Scenario: Unknown or archived account

- **WHEN** the `externalId` has no active account in the portfolio
- **THEN** the call fails with `BAD_REQUEST` and nothing is written

#### Scenario: Another workspace's portfolio

- **WHEN** the portfolio belongs to another workspace
- **THEN** the call fails with `NOT_FOUND` and nothing is written

### Requirement: A sync keeps contact corrections until the file changes

For each corrected field the apiserver SHALL record the value it had when it was first corrected. On
an UPDATE_EXISTING or REPLACE sync, a corrected field SHALL keep its correction while the row's value
is empty or equal to the recorded one (phones compared in E.164); any other value SHALL be stored and
SHALL end the correction. The record is internal and SHALL NOT appear in any API response.

#### Scenario: The file still has the old value

- **WHEN** a later UPDATE_EXISTING or REPLACE sync sends the value the field had before the
  correction, in any format, or none
- **THEN** the correction stays

#### Scenario: The file brings a new value

- **WHEN** a later UPDATE_EXISTING or REPLACE sync sends any other value
- **THEN** that value is stored
- **AND** the syncs after it update the field as usual

#### Scenario: A field is corrected twice

- **WHEN** an operator corrects a field that already has a correction
- **THEN** the recorded value stays the one from before the first correction
