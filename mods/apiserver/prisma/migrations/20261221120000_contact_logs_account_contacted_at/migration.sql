-- Recuperado reads each loan's gestiones by contactedAt. One statement, on its own, so it can be
-- built CONCURRENTLY: the table takes writes while the index builds.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "account_contact_logs_portfolioAccountId_contactedAt_idx" ON "account_contact_logs"("portfolioAccountId", "contactedAt");
