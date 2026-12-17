# portfolio-accounts Specification

## Purpose

TBD - created by archiving change portfolio-management. Update Purpose after archive.

## Requirements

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

### Requirement: Payments in the sync

A sync SHALL accept an optional `payments` list of `{ paymentId, externalId, date, amount }`, applied
after its rows and exits in the same transaction. `date` is a calendar date in the workspace's
timezone, stored without a timezone shift. A payment SHALL be identified by `externalId` and
`paymentId` within its portfolio. Payments SHALL NOT change an account's balance, installments,
promises or archived state, and a call with only payments SHALL archive nothing and leave the
portfolio's `lastSyncedAt` unchanged. The stored payments SHALL be the only source of every recovered
figure.

The result SHALL carry `payments`: the `created`, `updated`, `removed` and `unchanged` counts, the
`amount` of the created and updated ones, `unknownAccounts` and `inOtherPortfolio`.

Each payment SHALL store a snapshot of the account's gestiones in the 7 calendar days ending on the
payment's day, in the workspace's timezone, rebuilt only when the payment is created or updated.

#### Scenario: Payments of active, archived and new accounts

- **WHEN** a sync sends payments for an active account, one that left and one its rows create
- **THEN** the three are stored
- **AND** no account is archived or restored by them

#### Scenario: A payment is resent

- **WHEN** a stored payment is sent again
- **THEN** it counts as `unchanged` and nothing is written when its date and amount are the same
- **AND** it is replaced and counts as `updated` when either differs
- **AND** it is deleted and counts as `removed` when the amount is 0, or as `unchanged` when nothing
  was stored

#### Scenario: Another portfolio already has the payment

- **WHEN** another portfolio of the workspace holds the same `externalId`, `paymentId` and date,
  including when both syncs run at once
- **THEN** the payment is not stored here, any copy already here is deleted, and it is listed only in
  `inOtherPortfolio`
- **AND** the other portfolio's payment is unchanged

#### Scenario: The account was never in the portfolio

- **WHEN** a payment's `externalId` was never in the portfolio
- **THEN** the payment is skipped, its `externalId` is listed once in `unknownAccounts`, and the rest
  of the call is applied

#### Scenario: Gestión before the payment

- **WHEN** the account had a gestión 2 days before the payment
- **THEN** the payment has gestión
- **AND** a gestión only the day after, or only 8 days before, does not count

#### Scenario: Invalid payments reject the whole call

- **WHEN** a payment repeats a `paymentId` of the same account, or its date is not a real calendar
  date, is before 2000 or is after today in the workspace's timezone
- **THEN** the call fails with a validation error and nothing is written
- **AND** so does a REPLACE call with payments but no rows or exits, or a call in another mode with
  no rows, exits or payments

### Requirement: CSV column validation

The webapp CSV parser SHALL validate that required columns are present and that required fields in each row are non-empty before submitting rows to the API. Invalid files SHALL surface structured errors to the operator before any API call is made.

#### Scenario: Missing required columns are detected before upload

- **WHEN** an operator uploads a CSV that is missing any of `loan_id`, `full_name`, or `outstanding_balance` columns
- **THEN** parsing fails immediately with a message identifying the missing columns
- **AND** no rows are submitted to the API

#### Scenario: Rows with empty required fields are flagged

- **WHEN** a CSV row has an empty `loan_id`, `full_name`, or `outstanding_balance`
- **THEN** that row is excluded from the valid set
- **AND** a per-row error message is reported to the operator (e.g., "Row 4: loan_id is empty")
- **AND** only valid rows are submitted to the API

#### Scenario: loan_id is unique per portfolio

- **WHEN** the database already contains a `PortfolioAccount` with the same `portfolioId` and `loan_id`
- **THEN** the behavior is determined by the sync mode (skip, update, or replace) — never a duplicate-key error from the API

### Requirement: Account data fields

Each `PortfolioAccount` record SHALL carry the following fields derived from the CSV. Optional fields are omitted when the CSV cell is empty.

| CSV column              | Field                  | Required | Type                                                                   |
| ----------------------- | ---------------------- | -------- | ---------------------------------------------------------------------- |
| `loan_id`               | `externalId`           | yes      | string                                                                 |
| `full_name`             | `fullName`             | yes      | string                                                                 |
| `phone_number`          | `phone`                |          | string, normalized to E.164 at write time (see below)                  |
| `email`                 | `email`                |          | string                                                                 |
| `preferred_language`    | `preferredLanguage`    |          | string (BCP-47, e.g. `es-DO`)                                          |
| `best_time_to_call`     | `bestTimeToCall`       |          | string                                                                 |
| `customer_segment`      | `customerSegment`      |          | string                                                                 |
| `principal_amount`      | `principalAmount`      |          | decimal, the original loan amount                                      |
| `outstanding_principal` | `outstandingPrincipal` |          | decimal, principal still owed; null when the cell isn't a number       |
| `terms_amount`          | `termsAmount`          |          | decimal                                                                |
| `terms_frequency`       | `termsFrequency`       |          | string                                                                 |
| `terms_length`          | `termsLength`          |          | integer                                                                |
| `outstanding_balance`   | `outstandingBalance`   | yes      | decimal                                                                |
| `days_past_due`         | `daysPastDue`          |          | integer                                                                |
| `missed_installments`   | `missedInstallments`   |          | integer                                                                |
| `last_payment_date`     | `lastPaymentDate`      |          | ISO date                                                               |
| `last_payment_amount`   | `lastPaymentAmount`    |          | decimal                                                                |
| `negotiation_options`   | `negotiationOptions`   |          | JSON string — array of `{terms_amount, terms_frequency, terms_length}` |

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

### Requirement: Hot-path suppression fields on PortfolioAccount

`PortfolioAccount` SHALL carry denormalized hot-path fields so the engine can perform
dispatch filtering without requiring a full contact-log join:

- `lastContactedAt DateTime?` — timestamp of the most recent outreach attempt
- `suppressUntil DateTime?` — if set and in the future, the engine SHALL skip this
  account; the API server sets this field when writing contact log entries with
  suppression-triggering outcomes
- `intentStatus IntentStatus?` — semantic status derived from AI outcomes; a Prisma
  enum whose only value is `INTENT_MET`; null means no notable intent has been captured

`IntentStatus` SHALL carry exactly one value, `INTENT_MET`, meaning the debt is settled and
there is nothing left to collect. It is the only condition under which the engine suppresses
an account on its own, because it is a statement about the debt itself rather than an
inference about a contact point.

The `WRONG_NUMBER` and `OPT_OUT` intent statuses SHALL NOT exist. Nothing populates them: a
delivery failure records `delivery` `FAILED`, an identity claim records `outcome`
`WRONG_PARTY`, and a request to stop contact records `outcome` `OPT_OUT` — all on the
gestión, none setting an account-level flag. Removing a contact point from outreach is an
explicit, labelled decision on the workspace Do Not Contact list, reached by the engine
through the `DNC_CHECK` trigger, not something inferred from an interaction.

These fields are written by the API server when processing contact log entries; they
are NOT editable directly by operators through the portfolio account edit flow.

#### Scenario: Engine uses suppressUntil to skip accounts

- **WHEN** the engine evaluates an account for dispatch
- **AND** `suppressUntil` is set to a future timestamp
- **THEN** the engine SHALL skip the account
- **AND** no contact log entry is written for that skip

#### Scenario: A delivery failure leaves intentStatus untouched

- **WHEN** a gestión is written for an account with `delivery` `FAILED`
- **THEN** the account's `intentStatus` is unchanged and it remains eligible for dispatch

#### Scenario: A wrong-party finding leaves intentStatus untouched

- **WHEN** a gestión is written for an account with `outcome` `WRONG_PARTY`
- **THEN** the account's `intentStatus` is unchanged and it remains eligible for dispatch

#### Scenario: An opt-out leaves intentStatus untouched

- **WHEN** a gestión is written for an account with `outcome` `OPT_OUT`
- **THEN** the account's `intentStatus` is unchanged and it remains eligible for dispatch
- **AND** honouring the request requires a Do Not Contact entry for the contact point

#### Scenario: Operator can clear suppressUntil via API

- **WHEN** an operator invokes the clear-suppression action for an account
- **THEN** `suppressUntil` is set to null
- **AND** `intentStatus` is optionally cleared if the operator confirms
- **AND** the account becomes eligible for dispatch on the next engine cycle

#### Scenario: CSV sync does not reset suppression fields

- **WHEN** a CSV sync updates account data for an existing account
- **THEN** `lastContactedAt`, `suppressUntil`, and `intentStatus` are NOT overwritten
- **AND** all other account data fields (outstandingBalance, phone, etc.) are updated
  as defined by the sync mode

### Requirement: Account contact correction

The apiserver SHALL let an operator correct one active account's `fullName`, `phone` or `email`,
identified by portfolio and `externalId`. An omitted field SHALL stay unchanged and `null` SHALL
clear `phone` or `email`. `phone` SHALL be validated and stored in E.164. A correction SHALL NOT
change any other field, the account's `lastSyncedAt`, or its exits and payments.

#### Scenario: Phone is corrected

- **WHEN** an operator corrects an account's phone to "+1 (809) 555-0123"
- **THEN** `+18095550123` is stored
- **AND** the other fields, `lastSyncedAt` and the payments are unchanged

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
