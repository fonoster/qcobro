## Why

An operator who needs to fix one person in a portfolio (a wrong phone, someone who already paid)
can only do it by importing a CSV. In a portfolio of more than 50 accounts they can't even find the
person, because search covers only the loaded page (#274).

## What Changes

- Search in a portfolio's accounts runs on the server, over every active account, by name,
  externalId or phone, ignoring case and accents.
- "Editar contacto" corrects one account's name, phone or email. The sync keeps a correction until
  the client's file brings a new value.
- "Quitar de la cartera" removes one account with a reason, through the sync's existing `exits`.
  Al día and Saldada record the payment.
- A sync call with only `exits` no longer moves the portfolio's `lastSyncedAt`.

## Capabilities

### Modified Capabilities

- `portfolio-accounts`: account search, contact corrections, and what the sync does with them.
- `portfolios`: when `lastSyncedAt` is stamped.
- `portfolio-row-actions`: the removal dialog may take the installments and amount paid.
- `web-console`: search, edit and remove in the portfolio detail page.

## Impact

- `portfolios.listAccounts` takes `search`; new `portfolios.updateAccount`. Both additive.
- One additive migration: `portfolio_accounts.contactCorrections`.
- PostgreSQL 13 or later with a UTF8 database, for `normalize()`.
