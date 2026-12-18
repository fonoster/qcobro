-- The loan columns can be stored as unknown (null). Defaults stay 0 and existing values stay.
-- Each ALTER waits at most 5s for its lock: a running sync holds these tables.
SET lock_timeout = '5s';

ALTER TABLE "portfolio_accounts" ALTER COLUMN "principalAmount" DROP NOT NULL,
  ALTER COLUMN "termsAmount" DROP NOT NULL,
  ALTER COLUMN "termsLength" DROP NOT NULL,
  ALTER COLUMN "daysPastDue" DROP NOT NULL,
  ALTER COLUMN "missedInstallments" DROP NOT NULL;

ALTER TABLE "account_exits" ALTER COLUMN "missedInstallments" DROP NOT NULL,
  ALTER COLUMN "termsAmount" DROP NOT NULL;
