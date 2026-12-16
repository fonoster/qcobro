-- The payments a client received, sent in the sync. paymentId is the client's own id, unique per account.
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "hasGestion" BOOLEAN NOT NULL,
    "lastTouchAgentType" "AgentType",
    "lastTouchOutcome" "Outcome",
    "daysSinceLastTouch" INTEGER,
    "campaignIds" TEXT[],
    "context" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payments_portfolioId_date_idx" ON "payments"("portfolioId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "payments_portfolioAccountId_paymentId_key" ON "payments"("portfolioAccountId", "paymentId");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "portfolio_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
