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

The listing SHALL accept an optional `status`, defaulting to `IN_PORTFOLIO`: `IN_PORTFOLIO` lists
the active accounts, and `CAUGHT_UP`, `PAID_OFF`, `WRITTEN_OFF`, `OTHER` or `UNKNOWN` lists the
accounts that left with that status (the reason of their latest exit; an account archived without
an exit reads as `UNKNOWN`). Each row SHALL carry its `status` and the names `originalPrincipal`,
`installmentAmount`, `installmentFrequency` and `totalInstallments` beside `principalAmount`,
`termsAmount`, `termsFrequency` and `termsLength`. The old names SHALL read an unknown value as 0;
the new names SHALL return `null`.

#### Scenario: Accounts that left are listed by status

- **WHEN** an operator lists a portfolio with `status: "PAID_OFF"`
- **THEN** only the accounts whose latest exit is `PAID_OFF` are returned, each with that `status`

#### Scenario: An unknown value reads as 0 under the old name and null under the new one

- **WHEN** an account's installment amount is stored as null
- **THEN** its row carries `termsAmount: 0` and `installmentAmount: null`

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

### Requirement: Console CSV import through portfolios.sync

The console's "Importar cuentas" dialog SHALL send the file through `portfolios.sync`. The operator
SHALL choose what happens to the accounts not in the file, "Salen de la cartera" (`REMOVE`) or
"Siguen en la cartera" (`KEEP`), with neither preselected and "Revisar" disabled until one is
chosen. "Revisar" SHALL send the call with `dryRun: true` and show what it would change: new,
updated and returning accounts, the accounts leaving by status, the accounts leaving because they
are not in the file (first, as a warning, when the server returns `LARGE_REMOVAL`), the rows the
server rejected and its warnings, each named by its file row and CSV column. "Importar" SHALL send
the same input without `dryRun`. A row the server rejects SHALL keep its account as it was and SHALL
NOT block the rest. A failed call (`EMPTY_REMOVE`, `FIELD_UNUSABLE` or any other) SHALL show its
message in the review with "Importar" disabled.

#### Scenario: Revisar waits for a choice

- **WHEN** an operator picks a valid file
- **THEN** "Revisar" stays disabled until one of the two options is chosen

#### Scenario: The review saves nothing

- **WHEN** a file leaves 3 accounts of the portfolio out under "Salen de la cartera"
- **THEN** the review shows 3 accounts leaving because they are not in the file
- **AND** nothing is saved until the operator presses "Importar"

#### Scenario: A rejected row doesn't block the import

- **WHEN** a row has a negative `outstanding_balance`
- **THEN** the review lists it by row, `loan_id` and column, the rest is imported, and that account
  keeps its values

### Requirement: CSV column validation

The CSV parser (`parseCsv` in `@qcobro/common`) SHALL read a file into `portfolios.sync` entries and
report file errors, each as `{ code, row, column }`, before any call is made. `loan_id` is the only
required header. `status` is optional; empty means `IN_PORTFOLIO`; the others are `CAUGHT_UP`,
`PAID_OFF`, `WRITTEN_OFF` and `OTHER`, and a leaving row needs only `loan_id` and `status`. The old
header names `principal_amount`, `terms_amount`, `terms_frequency` and `terms_length` and the new
`original_principal`, `installment_amount`, `installment_frequency` and `total_installments` SHALL
both be accepted. Counts SHALL accept `15` and `15.0`; money SHALL accept `1500.50` and `1,500.50`;
dates SHALL be `YYYY-MM-DD`. An empty cell SHALL be sent as an empty value, never 0; without an
`outstanding_principal` column, `IN_PORTFOLIO` entries send `outstandingPrincipal: null`. Row numbers
count the header as row 1.

File errors, which block the file: a missing `loan_id` header, an unknown header, both names of one
field, a row with an empty `loan_id`, an unknown `status`, and a number or date its column can't
hold. A missing `full_name` or `outstanding_balance` on an `IN_PORTFOLIO` row is the server's to
reject.

#### Scenario: Unknown column

- **WHEN** a file has a `phone` header
- **THEN** the dialog shows "Columna desconocida: phone" and nothing is sent

#### Scenario: A count with a fraction

- **WHEN** `days_past_due` is `15.0`
- **THEN** 15 is stored
- **AND** `15.5` is a file error naming its row and column

#### Scenario: Old and new header names

- **WHEN** one file has `terms_amount` and another `installment_amount`
- **THEN** both store the installment amount
- **AND** a file with both is a file error

#### Scenario: loan_id is unique per portfolio

- **WHEN** the database already contains a `PortfolioAccount` with the same `portfolioId` and `loan_id`
- **THEN** the sync updates that account — never a duplicate-key error from the API

### Requirement: Account data fields

Each `PortfolioAccount` record SHALL carry the following fields derived from the CSV. An empty optional cell is stored empty. Where two CSV columns are listed, either name is accepted.

| CSV column                                 | Field                  | Required | Type                                                                   |
| ------------------------------------------ | ---------------------- | -------- | ---------------------------------------------------------------------- |
| `loan_id`                                  | `externalId`           | yes      | string                                                                 |
| `full_name`                                | `fullName`             | yes      | string                                                                 |
| `phone_number`                             | `phone`                |          | string, normalized to E.164 at write time (see below)                  |
| `email`                                    | `email`                |          | string                                                                 |
| `preferred_language`                       | `preferredLanguage`    |          | string (BCP-47, e.g. `es-DO`)                                          |
| `best_time_to_call`                        | `bestTimeToCall`       |          | string                                                                 |
| `customer_segment`                         | `customerSegment`      |          | string                                                                 |
| `original_principal`, `principal_amount`   | `principalAmount`      |          | decimal, the original loan amount                                      |
| `outstanding_principal`                    | `outstandingPrincipal` |          | decimal, principal still owed; null when the cell is empty             |
| `installment_amount`, `terms_amount`       | `termsAmount`          |          | decimal                                                                |
| `installment_frequency`, `terms_frequency` | `termsFrequency`       |          | string                                                                 |
| `total_installments`, `terms_length`       | `termsLength`          |          | integer                                                                |
| `outstanding_balance`                      | `outstandingBalance`   | yes      | decimal                                                                |
| `days_past_due`                            | `daysPastDue`          |          | integer                                                                |
| `missed_installments`                      | `missedInstallments`   |          | integer                                                                |
| `last_payment_date`                        | `lastPaymentDate`      |          | ISO date                                                               |
| `last_payment_amount`                      | `lastPaymentAmount`    |          | decimal                                                                |
| `negotiation_options`                      | `negotiationOptions`   |          | JSON string — array of `{terms_amount, terms_frequency, terms_length}` |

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

### Requirement: Portfolio sync with one status per account

The apiserver SHALL expose the tRPC mutation `portfolios.sync`, taking `portfolioId`,
`missingAccounts` (`REMOVE` or `KEEP`, required), `accounts` and an optional `dryRun`. Each entry
SHALL name one account by `externalId` (compared after trimming, case-sensitive) and give its
`status`: `IN_PORTFOLIO` with the account's values, or a leaving status `CAUGHT_UP`, `PAID_OFF`,
`WRITTEN_OFF` or `OTHER`. `UNKNOWN` SHALL be set only by QCobro. `syncAccounts`, `classifyExits` and
`listExits` SHALL keep working unchanged.

With `REMOVE`, an account in the portfolio that `accounts` does not name SHALL leave as `UNKNOWN`;
with `KEEP` it SHALL be untouched. A rejected entry, of any status, SHALL count as named. Each entry
SHALL have the effect and counter below:

| Stored             | Sent                               | Effect                                                                                   | Counter     |
| :----------------- | :--------------------------------- | :--------------------------------------------------------------------------------------- | :---------- |
| Never seen         | `IN_PORTFOLIO`                     | Created                                                                                  | `created`   |
| In the portfolio   | `IN_PORTFOLIO`                     | Replaced in full; promises untouched                                                     | `updated`   |
| Left               | `IN_PORTFOLIO`                     | Back in the portfolio                                                                    | `returned`  |
| In the portfolio   | `CAUGHT_UP`, `PAID_OFF`            | Leaves; its PENDING promises become MET                                                  | `left`      |
| In the portfolio   | `WRITTEN_OFF`, `OTHER`             | Leaves; its PENDING promises become EXPIRED, or for `OTHER` follow the loan              | `left`      |
| Left as `UNKNOWN`  | Any leaving status                 | The exit takes that status; the promises it expired become MET for the two paid statuses | `corrected` |
| Left with status X | X                                  | Nothing                                                                                  | `unchanged` |
| Left with status X | Another, within 7 days of the exit | The exit takes the new status; the promises that exit resolved follow it                 | `corrected` |
| Left with status X | Another, later                     | Nothing; warning `STATUS_NOT_CHANGED`                                                    | `unchanged` |
| Never seen         | Any leaving status                 | Nothing is stored                                                                        | `notFound`  |

An account archived without an exit SHALL read as `UNKNOWN`, and a leaving status for it SHALL count
as `unchanged`. A promise an exit resolved, MET or EXPIRED, SHALL carry that exit's id. The number of
entries SHALL always equal `created + updated + returned + corrected + unchanged + notFound` plus the
four sent leaving statuses in `left` plus the rejected entries; `notListed` SHALL count the accounts
in the portfolio that were not named, and with `REMOVE` it SHALL equal `left.UNKNOWN`.

An `IN_PORTFOLIO` entry SHALL replace the account: an optional value that is omitted, `null` or not
usable SHALL be stored as null, never as 0, also over a stored 0, and `cleared` SHALL count per field
the accounts whose stored value was emptied. Hand-corrected `fullName`, `phone` and `email` SHALL
stay while the entry sends the value from before the correction, or none. A phone SHALL be stored
normalized to E.164 and SHALL be usable only with its country code.

A rejected entry for an account in the portfolio SHALL leave the account as it was and SHALL hold it
from contact (`syncRejectedAt`) until an accepted entry for it. `dryRun: true` SHALL return the
result the call would have and write nothing. Every call that saves SHALL write the day's principal
total from the accounts in the portfolio after it, and the portfolio's `accountCount`,
`totalOutstandingBalance` and `lastSyncedAt`.

An `IN_PORTFOLIO` entry within 7 days of an `UNKNOWN` exit SHALL undo that exit: every promise it
expired SHALL be PENDING again, due or not, and campaign counters and suppression SHALL stay. Any
other return SHALL start a new stay: `intentStatus` and `suppressUntil` cleared, and each of the
account's campaign states with `attemptCount` 0, `attemptsToday` 0 and `suppressUntil` null; no
promise reopens and the gestiones and promises stay. Both SHALL set the exit's `reenteredAt`.

#### Scenario: An account not named leaves and comes back

- **WHEN** a `REMOVE` call leaves out an account with a PENDING promise
- **THEN** the account leaves as `UNKNOWN` and the promise is EXPIRED
- **AND WHEN** it comes back as `IN_PORTFOLIO` 2 days later, even past the promise's due date
- **THEN** the promise is PENDING again

#### Scenario: A late correction is refused with a warning

- **WHEN** an exit sent as `OTHER` is sent as `CAUGHT_UP` 2 days later
- **THEN** the promise that exit expired is MET
- **AND WHEN** the correction comes 30 days later instead
- **THEN** nothing changes and the warning `STATUS_NOT_CHANGED` is returned

#### Scenario: A return after a paid exit starts a new stay

- **WHEN** an account with `intentStatus` INTENT_MET, at a campaign's attempt cap, left as
  `PAID_OFF` and comes back as `IN_PORTFOLIO` 30 days later
- **THEN** the next tick dispatches to it
- **AND** its earlier gestiones are still listed

#### Scenario: One bad entry doesn't fail the call

- **WHEN** one of 300 entries has a negative balance
- **THEN** 299 are saved and that entry is in `rejected`
- **AND** its account stays in the portfolio with its stored values and is held from contact

#### Scenario: The same call twice

- **WHEN** the same call is sent twice
- **THEN** the second changes no account, exit or promise

### Requirement: Two layers of sync validation

A strict shape schema SHALL decide whether a `portfolios.sync` call fails, with QCobro's own codes
and never the validator's: `REQUIRED` (a missing `portfolioId`, `missingAccounts`, `accounts` or
entry `externalId`), `INVALID_VALUE` (`missingAccounts` not `REMOVE` or `KEEP`, `accounts` not a
list of objects) and `UNKNOWN_FIELD` (a key that doesn't exist, at the top or in an entry). The
function SHALL also fail the call with `EMPTY_REMOVE` when `REMOVE` has no `IN_PORTFOLIO` entry and
would remove accounts as missing, and with `FIELD_UNUSABLE` when one field is unusable in more than
half of the entries that carry it, and in at least 10. Nothing SHALL be saved when the call fails.

Entry values SHALL be checked one entry at a time. An entry SHALL be rejected with `REQUIRED`
(`status`, `fullName`, `outstandingBalance` or the `outstandingPrincipal` key missing on an
`IN_PORTFOLIO` entry), `INVALID_VALUE` (an unknown status, a required value that is not usable) or
`DUPLICATE` (every entry with an `externalId` that appears more than once). The result SHALL carry
the warnings `VALUE_DROPPED`, `NO_CONTACT_DATA`, `PRINCIPAL_ABOVE_BALANCE`, `STATUS_NOT_CHANGED`
and `LARGE_REMOVAL`, each with its count and its first 100 entries. The values of a leaving entry
other than `externalId` and `status` SHALL be neither checked nor stored.

#### Scenario: A call without missingAccounts fails

- **WHEN** a call omits `missingAccounts`, or carries a key such as `termsAmount`
- **THEN** it fails with `REQUIRED` or `UNKNOWN_FIELD` and nothing is saved

#### Scenario: National phones

- **WHEN** 300 entries carry phones in national format (`809-555-0123`)
- **THEN** the call fails with `FIELD_UNUSABLE`
- **AND WHEN** only 3 of 300 do
- **THEN** those accounts are saved without phone and listed in `VALUE_DROPPED`

#### Scenario: An empty REMOVE

- **WHEN** a `REMOVE` call has `accounts: []` and the portfolio has accounts
- **THEN** it fails with `EMPTY_REMOVE`
- **AND WHEN** a `REMOVE` call has only leaving entries that name every account
- **THEN** it is accepted

### Requirement: A promise follows its loan between portfolios of one client

A _sibling_ SHALL be the account with the same `externalId` in another portfolio of the workspace
with the same `clientId` (compared exactly); with more than one, the one created last. When an
account with a PENDING promise leaves as `UNKNOWN` or `OTHER` while a sibling is in its portfolio,
the promise SHALL move to the sibling and stay PENDING. When an account is created or returns within
7 days of a sibling's `UNKNOWN` or `OTHER` exit, the promises that exit expired SHALL move to it and
be PENDING again, due or not, with no exit linked. A moved promise due today or later SHALL suppress
the receiving account until the end of its due date in the workspace's timezone, unless it is already
suppressed later; a new stay clears suppression first. A `PAID_OFF`, `CAUGHT_UP` or `WRITTEN_OFF`
exit SHALL never move a promise, and a correction or an undo SHALL not touch a promise that moved.
Calls for portfolios with the same `clientId` SHALL run one at a time.

#### Scenario: The loan moves to the next portfolio

- **WHEN** a loan with a PENDING promise due in 5 days is in portfolio A, and portfolio B with the
  same `clientId` adds it before or after A's `REMOVE` call leaves it out, or at the same time
- **THEN** the promise is PENDING on B's account and A's account has no PENDING promise
- **AND** the next tick excludes B's account as `account_suppressed` until the due date

#### Scenario: Another client

- **WHEN** the same move happens between portfolios with different `clientId`
- **THEN** the promise expires in A and B's account is contacted

### Requirement: Payments in the sync

`portfolios.sync` SHALL accept an optional `recentPayments` list, each entry an `externalId`, a
`paymentId`, a `date` (`YYYY-MM-DD` in the workspace's timezone), an `amount` above 0, and an
optional `voided`. Payments SHALL be applied after `accounts`, and SHALL never change an account,
keep it in the portfolio or count as naming it under `REMOVE`.

A _stay_ SHALL be a period an account was in the portfolio: from the local day it entered (its
creation, or the re-entry after an exit) to the local day it left, both included, or to today
while it is in. An `UNKNOWN` exit undone within 7 days SHALL not end the stay; an account archived
without an exit row SHALL end its stay at `archivedAt`.

A payment SHALL be stored when its `externalId` is an account of the portfolio, its date falls in
one of that account's stays and is on or after today minus 90 days. Otherwise it SHALL not be
stored and SHALL count in `ignored` as `UNKNOWN_ACCOUNT`, `OUTSIDE_STAY` or `TOO_OLD`. A payment
SHALL be identified by its account and `paymentId`: resent identical it is `unchanged`; with
another date or amount it is `updated` when both dates are within the 90 days and the new one is
in a stay, and otherwise ignored with the stored row unchanged. `voided: true` SHALL void the
stored payment, or store a void with no date or amount when none is stored; a void SHALL be tested
on the stored date, and a voided payment SHALL be final (`ignored.VOIDED`). Entries for one
account and `paymentId` in one call SHALL act as one: a void wins, identical entries count once,
and different ones are all rejected as `DUPLICATE`. A missing value SHALL reject the entry as
`REQUIRED`, an unusable one as `INVALID_VALUE`, and a date after today as `FUTURE_DATE`; the rest
is saved. A `paymentId` starting with `console-` SHALL be stored with source `CONSOLE`. The same
payment sent to several portfolios SHALL be stored in each one whose stay covers its date,
independently.

#### Scenario: A payment in and out of the stay

- **WHEN** a payment is dated in the account's stay, and another before it entered or after it left
- **THEN** the first is stored and the second counts as `OUTSIDE_STAY` and is not stored

#### Scenario: A loan that moved between portfolios

- **WHEN** the same payments go to two portfolios of one client, the loan moved from the first to
  the second on day 10, and payments are dated days 5 and 15
- **THEN** the first stores day 5 only and the second day 15 only, in either order of calls

#### Scenario: A gap that an undone exit closes

- **WHEN** an account left as `UNKNOWN` and returns 2 days later
- **THEN** a payment dated in the gap, ignored while it was out, is stored when resent

#### Scenario: A void

- **WHEN** a stored payment is voided and then sent again
- **THEN** it stays voided and the resent entry counts as `ignored.VOIDED`

### Requirement: Recuperado comes only from payments

Recuperado (`recovery.summary`, `recovery.breakdown`, `recovery.list`, the Panel card, Progreso por
cartera and the Carteras column) SHALL add up only the stored, non-voided payments, each in the
period of its `date`. A status, a lower balance or `missedInstallments`, `lastPayment*`, or an exit
of any reason SHALL add no money, and no `Recovery` estimate SHALL be written or read. An exit SHALL
need only `externalId` and `reason`; `missedInstallments` and `termsAmount` on an exit SHALL be
accepted and ignored, and `recovery.list` SHALL take no `kind`.

A payment SHALL be _con gestión_ when either holds:

- a gestión with delivery `DELIVERED` on the same `externalId`, in any portfolio of the workspace
  with the same `clientId`, has its `contactedAt` on the payment's date or in the 7 days before it,
  in the workspace's timezone;
- a promise of that loan, recorded by a gestión in those portfolios on or before the payment's date,
  has a due date no more than 3 days before the payment's date (an early payment counts), whatever
  the promise's status.

Failed and dispatched gestiones SHALL never count. Con gestión SHALL be computed on read. A
`CONSOLE` payment SHALL count until a `CLIENT` payment of the same account is dated in the same
stay. A portfolio's figures SHALL count each of its payments; workspace figures SHALL count a
payment present in several portfolios of one client (same `externalId` and `paymentId`) once.

#### Scenario: Payments count on their own dates

- **WHEN** a loan's client sends a payment of 2000 dated October 31 and one of 3000 dated November 1,
  after a delivered gestión on October 28
- **THEN** October's Recuperado is 2000 and November's is 3000

#### Scenario: An exit adds no money

- **WHEN** an account leaves as `PAID_OFF` and no payment is sent
- **THEN** Recuperado is unchanged

#### Scenario: The 7-day window

- **WHEN** a payment is dated 7 days after a delivered gestión, and another 8 days after
- **THEN** the first is con gestión and the second is not

#### Scenario: A promise kept early

- **WHEN** a gestión recorded a promise due on day 20 and the payment is dated day 12, with no other
  gestión in the 7 days before
- **THEN** the payment is con gestión

#### Scenario: A console payment replaced by the client's

- **WHEN** an account removed as Al día in the console has a `CONSOLE` payment, and the client later
  sends a payment dated in the same stay
- **THEN** only the client's payment counts

### Requirement: Outreach templates read the new loan names

The outreach render context SHALL carry `originalPrincipal`, `installmentAmount`,
`installmentFrequency` and `totalInstallments` beside the old names, which stay. A null SHALL render
empty under the new names.

#### Scenario: An installment amount the lender didn't send

- **WHEN** a template renders `{{installmentAmount}}` for an account whose installment amount is null
- **THEN** it renders empty
