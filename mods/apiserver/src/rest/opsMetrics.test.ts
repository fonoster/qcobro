import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import type { OpsSnapshot } from "../functions/ops/readOpsSnapshot.js";
import { createOpsMetricsHandler } from "./opsMetrics.js";

const SECRET = "s0123456789abcdef0123456789abcdef";

async function get(authorization?: string, read = async () => ({ schema: 1 }) as OpsSnapshot) {
  const answer = { status: 200, body: undefined as unknown, reads: 0 };
  const res = {
    status(code: number) {
      answer.status = code;
      return res;
    },
    set: () => res,
    json(body: unknown) {
      answer.body = body;
      return res;
    }
  };
  const handler = createOpsMetricsHandler(SECRET, () => {
    answer.reads++;
    return read();
  });
  await handler({ headers: { authorization } } as Request, res as unknown as Response);
  return answer;
}

describe("GET /api/ops/metrics", () => {
  it("answers the snapshot to the token", async () => {
    const { status, body } = await get(`Bearer ${SECRET}`);
    assert.equal(status, 200);
    assert.deepEqual(body, { schema: 1 });
  });

  it("refuses a missing or wrong token without reading anything", async () => {
    for (const header of [undefined, SECRET, "Bearer ", `Bearer ${SECRET}0`, `Basic ${SECRET}`]) {
      const { status, reads } = await get(header);
      assert.equal(status, 401, String(header));
      assert.equal(reads, 0);
    }
  });

  it("answers 503 without the error's text when the read fails", async () => {
    const { status, body } = await get(`Bearer ${SECRET}`, () =>
      Promise.reject(new Error("postgres://user:pass@host"))
    );
    assert.equal(status, 503);
    assert.deepEqual(body, { error: "query_failed" });
  });
});
