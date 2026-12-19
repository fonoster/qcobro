import { getLogger } from "@fonoster/logger";
import * as SDK from "@fonoster/sdk";
import type { FonosterConfig } from "@qcobro/common";
import { isGrpcServiceError } from "./fonosterAuthErrors.js";

const logger = getLogger({ service: "fonoster-calls-status", filePath: import.meta.url });

/** `off`: Fonoster isn't configured, or has no billing. `unknown`: it didn't answer. */
export type FonosterCallsStatus = "ok" | "paused" | "unknown" | "off";

const TIMEOUT_MS = 8_000;
const GRPC_UNIMPLEMENTED = 12;

async function readPaused(settings: NonNullable<FonosterConfig>): Promise<boolean> {
  const client = new SDK.Client({
    accessKeyId: settings.accessKeyId,
    ...(settings.endpoint ? { endpoint: settings.endpoint } : {})
  } as ConstructorParameters<typeof SDK.Client>[0]);
  await client.loginWithApiKey(settings.apiKey, settings.apiSecret);
  return (await new SDK.Billing(client).getCallsStatus()).paused;
}

/**
 * Whether Fonoster is refusing this deployment's calls (out of credits, or its trial ended).
 * Logs in on every read: it runs once every few minutes, and a fresh login can't go stale.
 */
export function createFonosterCallsStatus(
  settings: FonosterConfig,
  read: typeof readPaused = readPaused,
  timeoutMs = TIMEOUT_MS
): () => Promise<FonosterCallsStatus> {
  return async () => {
    if (!settings) return "off";
    let timer: NodeJS.Timeout | undefined;
    try {
      const paused = await Promise.race([
        read(settings),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timed out")), timeoutMs);
        })
      ]);
      return paused ? "paused" : "ok";
    } catch (err) {
      if (isGrpcServiceError(err) && err.code === GRPC_UNIMPLEMENTED) return "off";
      logger.warn(
        `could not read Fonoster's calls status: ${err instanceof Error ? err.message : err}`
      );
      return "unknown";
    } finally {
      clearTimeout(timer);
    }
  };
}
