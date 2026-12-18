-- The principal each account still owes, as the client sends it. Null: not sent.
ALTER TABLE "portfolio_accounts" ADD COLUMN "outstandingPrincipal" DOUBLE PRECISION;

-- A portfolio's total outstanding principal per workspace-local day. Null when any active account
-- has none.
CREATE TABLE "portfolio_daily_principals" (
    "portfolioId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "assignedPrincipal" DOUBLE PRECISION,

    CONSTRAINT "portfolio_daily_principals_pkey" PRIMARY KEY ("portfolioId","day")
);

ALTER TABLE "portfolio_daily_principals" ADD CONSTRAINT "portfolio_daily_principals_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
