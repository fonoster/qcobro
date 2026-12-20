# ops-metrics

## Purpose

A read-only snapshot of the whole deployment for whoever runs it: the day's contacts, recovered
money, campaigns, customers, and the problems that are open now. The menu bar widget in
`ops/widgets` reads it. It isn't part of the product, and customers never see it.

## Requirements

### Requirement: Operations snapshot endpoint

The apiserver SHALL serve `GET /api/ops/metrics` only when `ops.enabled` is true in `qcobro.json`. The
request SHALL carry `ops.secret` as a bearer token. The apiserver SHALL NOT start with `ops.enabled`
true and no secret, or with one that isn't `s` followed by 32 hex digits. The endpoint SHALL only read.

#### Scenario: Off by default

- **WHEN** `qcobro.json` has no `ops` section
- **THEN** `GET /api/ops/metrics` answers 404

#### Scenario: Wrong token

- **WHEN** the request has no bearer token, or another one
- **THEN** the answer is 401 and nothing is read from the database

#### Scenario: The database can't be read

- **WHEN** a query fails
- **THEN** the answer is 503 `{"error":"query_failed"}`, with no detail of the error

### Requirement: Snapshot contents

The snapshot SHALL cover every workspace of the deployment: the last 24 hours' gestiones with their
result by channel and a 14-day series; the last 7 days' Recuperado per currency, by the console's rule
and in each workspace's timezone; the promises due today; campaigns, accounts and portfolios; and
workspaces, with billing figures only when billing is on. A gestión that corrects another SHALL NOT be
counted. The snapshot SHALL NOT contain a debtor's name, phone or email.

#### Scenario: Recovered money in two currencies

- **WHEN** one workspace collects in DOP and another in USD
- **THEN** the snapshot has one amount for each currency and never adds them

### Requirement: Open alerts

The snapshot SHALL list an alert while its condition holds, and SHALL drop it once it doesn't:

- `engine_stopped`: the engine is on and finished no tick in 5 minutes, or in three tick intervals if longer.
- `calls_paused`: Fonoster reports the workspace's calls as paused.
- `auto_paused`: a campaign is paused with `AUTO_ERROR_THRESHOLD`.
- `provider_errors`: 5 or more `SYSTEM_ERROR` dispatch failures on one channel in an hour.
- `channel_failing`: over 80% of one channel's attempts with a result in an hour failed, with at least 20.
- `no_results`: voice calls of the last 24 hours still have no result after 75 minutes.
- `sync_late`: a portfolio in an active campaign has not synced in 48 hours.
- `payment_failed`: a billing account's payment failed.

#### Scenario: Fonoster can't be asked

- **WHEN** Fonoster doesn't answer whether calls are paused
- **THEN** the snapshot is still served, with `calls_status: "unknown"` and no `calls_paused` alert

#### Scenario: The problem ends

- **WHEN** an auto-paused campaign is resumed
- **THEN** the next snapshot doesn't list it
