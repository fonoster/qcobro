import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fonosterConfigSchema } from "@qcobro/common";
import { FonosterCallRecordsClient, type CallRecordsApi } from "./fonosterCallRecordsClient.js";

/** Minimal, fully-defaulted settings — only the fields the schema actually requires. */
const settings = fonosterConfigSchema.parse({
  accessKeyId: "WOtest",
  apiKey: "key",
  apiSecret: "secret",
  webhookBaseUrl: "https://example.test"
})!;

const record = { vcon: { dialog: [] } };
const recording = { data: new ArrayBuffer(4), contentType: "audio/wav", contentHash: "abc" };

/** The SDK's `CallRecordsError`: a numeric HTTP `status` and a string `code`. */
function httpError(status: number, code: string): Error {
  return Object.assign(new Error(`records API: ${status} ${code}`), { status, code });
}

/** A gRPC `ServiceError`: a numeric `code`. */
function grpcError(code: number, message: string): Error {
  return Object.assign(new Error(message), { code });
}

const invalidRefreshToken = grpcError(16, "16 UNAUTHENTICATED: Invalid refresh token");

/**
 * A client whose logins are numbered from 1. `answer` decides each lookup's result from the
 * login it was made with; both methods go through it, and every lookup is recorded.
 */
function setup(answer: (login: number, callRef: string) => Promise<void> | void) {
  const state = { logins: 0, lookups: [] as string[] };
  const client = new FonosterCallRecordsClient(settings, async () => {
    const login = ++state.logins;
    const lookup = async (callRef: string) => {
      state.lookups.push(`${login}:${callRef}`);
      await answer(login, callRef);
    };
    return {
      getRecord: async (callRef: string) => {
        await lookup(callRef);
        return record;
      },
      getRecording: async (callRef: string) => {
        await lookup(callRef);
        return recording;
      }
    } as unknown as CallRecordsApi;
  });
  return { client, state };
}

describe("FonosterCallRecordsClient", () => {
  for (const [name, error] of [
    ["gRPC UNAUTHENTICATED from a refused refresh token", invalidRefreshToken],
    [
      "gRPC UNAVAILABLE naming a failed token refresh",
      grpcError(14, "Failed to refresh the access token: Invalid refresh token")
    ],
    ["HTTP 401 from the records API", httpError(401, "unauthenticated")]
  ] as const) {
    it(`logs in again and retries the same call on ${name}`, async () => {
      for (const method of ["getRecord", "getRecording"] as const) {
        const { client, state } = setup((login) => {
          if (login === 1) throw error;
        });

        const result = await client[method]("ref");
        if (method === "getRecord") assert.equal(result, record);
        else assert.deepEqual(result, { data: recording.data, contentType: "audio/wav" });
        assert.deepEqual(state.lookups, ["1:ref", "2:ref"]);

        await client[method]("later");
        assert.equal(state.logins, 2, "the new login is kept for later calls");
      }
    });
  }

  it("retries once only, and propagates the retry's error", async () => {
    const { client, state } = setup((login) => {
      throw login === 1 ? invalidRefreshToken : httpError(401, "unauthenticated");
    });

    await assert.rejects(client.getRecord("ref"), { status: 401 });
    assert.deepEqual(state.lookups, ["1:ref", "2:ref"]);
  });

  it("passes a 404 from the retry through unchanged", async () => {
    const notFound = httpError(404, "not_found");
    const { client } = setup((login) => {
      throw login === 1 ? invalidRefreshToken : notFound;
    });

    await assert.rejects(client.getRecording("ref"), (err) => err === notFound);
  });

  it("does not retry a failed login, and logs in again on the next call", async () => {
    let logins = 0;
    const client = new FonosterCallRecordsClient(settings, async () => {
      if (++logins === 1) throw invalidRefreshToken;
      return { getRecord: async () => record } as unknown as CallRecordsApi;
    });

    await assert.rejects(client.getRecord("ref"), (err) => err === invalidRefreshToken);
    assert.equal(logins, 1);
    assert.equal(await client.getRecord("ref"), record);
    assert.equal(logins, 2);
  });

  it("neither retries nor drops the login on a non-auth error", async () => {
    for (const error of [
      httpError(403, "permission_denied"),
      httpError(404, "not_found"),
      httpError(410, "erased"),
      httpError(503, "store_unavailable"),
      grpcError(14, "fonoster unavailable"),
      new Error("fetch failed")
    ]) {
      const { client, state } = setup((_login, callRef) => {
        if (callRef === "bad") throw error;
      });

      await assert.rejects(client.getRecording("bad"), (err) => err === error);
      await client.getRecord("ok");
      assert.deepEqual(state.lookups, ["1:bad", "1:ok"]);
    }
  });

  it("does not discard a newer login when a call on the old one fails late", async () => {
    let failStraggler!: (err: unknown) => void;
    const straggler = new Promise<void>((_, reject) => {
      failStraggler = reject;
    });
    const { client, state } = setup((login, callRef) => {
      if (login !== 1) return;
      if (callRef === "slow") return straggler;
      throw invalidRefreshToken;
    });

    const slow = client.getRecord("slow");
    await client.getRecord("fast");
    assert.equal(state.logins, 2);

    failStraggler(invalidRefreshToken);
    assert.equal(await slow, record);
    assert.deepEqual(state.lookups, ["1:slow", "1:fast", "2:fast", "2:slow"]);
    assert.equal(state.logins, 2, "the late failure reuses the newer login");
  });

  it("shares one new login between calls that fail together", async () => {
    const { client, state } = setup((login) => {
      if (login === 1) throw invalidRefreshToken;
    });

    await Promise.all(["a", "b", "c"].map((ref) => client.getRecord(ref)));
    assert.equal(state.logins, 2);
  });
});
