# sdk-portfolios Specification

## Purpose

The `client.portfolios` resource of `@qcobro/sdk` — typed methods for listing, reading, creating,
updating, deleting portfolios and listing/synchronizing their accounts, with client-side validation
of inputs against the shared `@qcobro/common` schemas.

## Requirements

### Requirement: Portfolios namespace

The SDK `Client` SHALL expose a `portfolios` namespace whose methods map to the apiserver's
portfolio operations with friendly names and fully-typed inputs and results, without exposing the
underlying transport's `query`/`mutate` idiom. Results SHALL be typed from the server's router type.

#### Scenario: Methods are discoverable on the client

- **WHEN** a developer accesses `client.portfolios`
- **THEN** it provides `list`, `get`, `create`, `update`, `delete`, `listAccounts`,
  `updateAccount`, `sync` and `syncAccounts` methods that each return a typed promise

### Requirement: List and read portfolios

`client.portfolios.list` SHALL return the active workspace's portfolios, optionally including
archived ones. `client.portfolios.get` SHALL return a single portfolio by id within the active
workspace.

#### Scenario: List active portfolios

- **WHEN** `list()` is called in an authenticated, workspace-scoped client
- **THEN** the non-archived portfolios of the active workspace are returned

#### Scenario: Include archived portfolios

- **WHEN** `list({ includeArchived: true })` is called
- **THEN** archived portfolios are included in the result

#### Scenario: Get a portfolio by id

- **WHEN** `get({ id })` is called with an id in the active workspace
- **THEN** that portfolio is returned

### Requirement: Create, update, and delete portfolios

`client.portfolios.create`, `update`, and `delete` SHALL create, modify, and remove portfolios in the
active workspace. Updating a portfolio's archived flag SHALL archive or restore it. A
portfolio SHALL NOT carry a currency — currency is a workspace-level setting (see
`workspace-settings`), so `create` SHALL NOT accept a `currency` argument.

#### Scenario: Create a portfolio

- **WHEN** `create({ name, clientId })` is called with valid input
- **THEN** a new portfolio is created in the active workspace and returned
- **AND** no currency is accepted or stored on the portfolio

#### Scenario: Archive via update

- **WHEN** `update({ id, archived: true })` is called
- **THEN** the portfolio is marked archived

#### Scenario: Delete a portfolio

- **WHEN** `delete({ id })` is called for a portfolio in the active workspace
- **THEN** the portfolio is removed

### Requirement: List and synchronize accounts

`client.portfolios.listAccounts` SHALL return a page of a portfolio's accounts with a total count,
validating its input with the server's own `listAccountsInputSchema`, so `status` and `search`
reach the server. `client.portfolios.updateAccount` SHALL correct one account's `fullName`,
`phone` or `email` with the server's `updateAccountInputSchema`: an omitted field is unchanged and
`null` clears `phone` or `email`. `client.portfolios.syncAccounts` SHALL synchronize a batch of account rows into a portfolio using one
of the supported modes: `APPEND_ONLY`, `UPDATE_EXISTING`, or `REPLACE`.

#### Scenario: List accounts with paging

- **WHEN** `listAccounts({ portfolioId, limit, offset })` is called
- **THEN** the matching page of accounts and the total count are returned

#### Scenario: Filter accounts by status and text

- **WHEN** `listAccounts({ portfolioId, search: "ana", status: "UNKNOWN" })` is called
- **THEN** the request carries both `search` and `status`

#### Scenario: Correct one account's phone

- **WHEN** `updateAccount({ portfolioId, externalId, phone })` is called
- **THEN** the request carries only `portfolioId`, `externalId` and `phone`

#### Scenario: Synchronize accounts

- **WHEN** `syncAccounts({ portfolioId, mode, rows })` is called with valid rows and a supported mode
- **THEN** the accounts are synchronized into the portfolio according to the mode

### Requirement: Sync a portfolio with one status per account

`client.portfolios.sync` SHALL send `portfolios.sync` with the input as given, after validating it
only with the shape schema `portfolioSyncInputSchema`: entry values are judged by the server and
come back in the result's `rejected` and `warnings`. It SHALL return the server's
`PortfolioSyncResult` unchanged, and the call SHALL travel on a request of its own, never batched
with another call.

#### Scenario: A bad entry value reaches the server

- **WHEN** `sync` is called with one entry whose `outstandingBalance` is negative
- **THEN** the request is sent, and the result's `rejected` names that entry

#### Scenario: Two syncs started together

- **WHEN** two `sync` calls are started together
- **THEN** they travel as two requests

### Requirement: Client-side input validation

Before sending a request, each `portfolios` method SHALL validate its input against the shared
`@qcobro/common` schema for that operation; for `sync` that is the shape schema alone. Invalid
input SHALL be rejected with a structured validation error and SHALL NOT result in a network
request. A server response with `BAD_REQUEST` carrying `data.validation` SHALL be thrown, by every
SDK method, as the same `ValidationError`, with the server's `field`, `code` and `message` in
`fieldErrors`.

#### Scenario: sync without missingAccounts

- **WHEN** `sync` is called without `missingAccounts`
- **THEN** it throws `ValidationError` with the code `REQUIRED` and no request is sent

#### Scenario: A server-side validation failure

- **WHEN** the server answers `sync` with a `BAD_REQUEST` whose `data.validation` carries
  `EMPTY_REMOVE`
- **THEN** the SDK throws `ValidationError` with that code in `fieldErrors`

#### Scenario: Invalid input rejected before the request

- **WHEN** a portfolio method is called with input that violates the shared schema (e.g. an empty
  `name` or an unknown sync `mode`)
- **THEN** the call rejects with a structured validation error and no request is sent to the server

#### Scenario: Valid input passes validation and is sent

- **WHEN** a portfolio method is called with input that satisfies the shared schema
- **THEN** validation passes and the request is sent to the server
