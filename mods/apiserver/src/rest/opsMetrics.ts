import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { getLogger } from "@fonoster/logger";
import type { OpsSnapshot } from "../functions/ops/readOpsSnapshot.js";

const logger = getLogger({ service: "ops", filePath: import.meta.url });

const sha = (value: string) => createHash("sha256").update(value).digest();

/** `GET /api/ops/metrics`: one snapshot for whoever holds the operator's bearer token. */
export function createOpsMetricsHandler(secret: string, readSnapshot: () => Promise<OpsSnapshot>) {
  return async (req: Request, res: Response): Promise<void> => {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
    if (!token || !timingSafeEqual(sha(token), sha(secret))) {
      res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "unauthorized" });
      return;
    }
    try {
      res.json(await readSnapshot());
    } catch (err) {
      logger.error(`ops snapshot failed: ${err instanceof Error ? err.message : err}`);
      res.status(503).json({ error: "query_failed" });
    }
  };
}
