/**
 * The `skip` option for a suite that needs a real Postgres. It skips without `DATABASE_URL`,
 * except under `QCOBRO_REQUIRE_DB=1` (set by CI's e2e job), where a missing URL fails the
 * suite instead of letting it pass unrun.
 */
export function integrationSkip(env: NodeJS.ProcessEnv = process.env): string | false {
  if (env.DATABASE_URL) return false;
  if (env.QCOBRO_REQUIRE_DB === "1") {
    throw new Error("DATABASE_URL is required when QCOBRO_REQUIRE_DB=1");
  }
  return "no DATABASE_URL";
}
