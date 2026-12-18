-- portfolios.sync holds an account whose entry it rejected: the engine skips it until a later
-- call accepts an entry for it. A nullable column without a default: no rewrite, no backfill.
SET lock_timeout = '5s';
ALTER TABLE "portfolio_accounts" ADD COLUMN "syncRejectedAt" TIMESTAMP(3);
