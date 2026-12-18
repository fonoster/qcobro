-- Payments the client sends through portfolios.sync. A new, empty table: no backfill.
CREATE TYPE "PaymentSource" AS ENUM ('CLIENT', 'CONSOLE');

CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "date" DATE,
    "amount" DOUBLE PRECISION,
    "voidedAt" TIMESTAMP(3),
    "source" "PaymentSource" NOT NULL DEFAULT 'CLIENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payments_amount_check" CHECK ("amount" > 0)
);

CREATE UNIQUE INDEX "payments_portfolioAccountId_paymentId_key" ON "payments"("portfolioAccountId", "paymentId");

-- Each sync looks its payments up by portfolio and paymentId.
CREATE INDEX "payments_portfolioId_paymentId_idx" ON "payments"("portfolioId", "paymentId");

CREATE INDEX "payments_portfolioId_date_idx" ON "payments"("portfolioId", "date");

ALTER TABLE "payments" ADD CONSTRAINT "payments_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payments" ADD CONSTRAINT "payments_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "portfolio_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
