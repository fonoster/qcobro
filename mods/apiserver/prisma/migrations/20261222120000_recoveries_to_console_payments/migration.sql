-- Recuperado now reads only payments. Each recovery recorded before this release becomes a console
-- payment, on the workspace-local day it was detected and for the same amount, so the months
-- already shown keep their figure. A client payment stored later for the same account and stay
-- replaces it, as it replaces any console payment. The recoveries table is left as it is.
INSERT INTO "payments" (
  "id", "portfolioId", "portfolioAccountId", "paymentId", "date", "amount", "source",
  "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  r."portfolioId",
  r."portfolioAccountId",
  'console-recovery-' || r."id",
  (r."detectedAt" AT TIME ZONE 'UTC' AT TIME ZONE COALESCE(ws."timezone", 'America/Santo_Domingo'))::date,
  r."amount",
  'CONSOLE',
  now(),
  now()
FROM "recoveries" r
JOIN "portfolios" p ON p."id" = r."portfolioId"
LEFT JOIN "workspace_settings" ws ON ws."workspaceRef" = p."workspaceRef"
WHERE r."amount" > 0
ON CONFLICT ("portfolioAccountId", "paymentId") DO NOTHING;
