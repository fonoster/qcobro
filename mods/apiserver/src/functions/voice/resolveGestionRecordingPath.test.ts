import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getLogger } from "@fonoster/logger";
import { resolveGestionRecordingPath } from "./resolveGestionRecordingPath.js";

function records(byRef: Record<string, unknown>) {
  const calls: string[] = [];
  return {
    calls,
    client: {
      getRecord: async (callRef: string) => {
        calls.push(callRef);
        const r = byRef[callRef];
        if (r instanceof Error) throw r;
        if (!r) throw Object.assign(new Error("records API: 404 not_found"), { status: 404 });
        return r as never;
      }
    }
  };
}

const withRecording = { vcon: { dialog: [{ type: "recording" }], fonoster: {} } };
const withoutRecording = { vcon: { dialog: [{ type: "text", body: "Hola" }], fonoster: {} } };
const withheld = {
  vcon: { dialog: [{ type: "recording" }], fonoster: { recordingWithheld: "redaction" } }
};

describe("resolveGestionRecordingPath", () => {
  it("returns the recording endpoint path when the call record has a recording", async () => {
    const r = records({ "call-1": withRecording });
    const path = await resolveGestionRecordingPath(
      { id: "g1", agentType: "VOICE_AI", providerRef: "call-1" },
      r.client
    );
    assert.equal(path, "/api/gestiones/g1/recording");
    assert.deepEqual(r.calls, ["call-1"]);
  });

  it("returns null when the record has no recording entry or withholds it", async () => {
    const r = records({ a: withoutRecording, b: withheld });
    for (const ref of ["a", "b"]) {
      assert.equal(
        await resolveGestionRecordingPath(
          { id: "g1", agentType: "VOICE_PRERECORDED", providerRef: ref },
          r.client
        ),
        null
      );
    }
  });

  it("returns null when the record is not found or the lookup fails", async () => {
    const r = records({ boom: new Error("records API: 502 bad_gateway") });
    for (const ref of ["missing", "boom"]) {
      assert.equal(
        await resolveGestionRecordingPath(
          { id: "g1", agentType: "VOICE_AI", providerRef: ref },
          r.client
        ),
        null
      );
    }
  });

  it("logs a failed lookup as an error, but not a record that doesn't exist (404, 410)", async (t) => {
    // Loggers are cached by service name, so this is the one the function logs through.
    const logger = getLogger({ service: "gestion-recording", filePath: import.meta.url });
    const error = t.mock.method(logger, "error", () => logger);
    const httpError = (status: number) =>
      Object.assign(new Error(`records API: ${status}`), { status });
    const r = records({
      missing: httpError(404),
      erased: httpError(410),
      forbidden: httpError(403),
      down: httpError(502),
      auth: Object.assign(new Error("Invalid refresh token"), { code: 16 })
    });
    const errorsFor = async (ref: string) => {
      error.mock.resetCalls();
      const path = await resolveGestionRecordingPath(
        { id: "g1", agentType: "VOICE_AI", providerRef: ref },
        r.client
      );
      assert.equal(path, null);
      return error.mock.callCount();
    };

    for (const ref of ["missing", "erased"]) assert.equal(await errorsFor(ref), 0, ref);
    for (const ref of ["forbidden", "down", "auth"]) assert.equal(await errorsFor(ref), 1, ref);
  });

  it("does not look anything up for a non-voice gestión, one with no providerRef, or no client", async () => {
    const r = records({ "call-1": withRecording });
    assert.equal(
      await resolveGestionRecordingPath(
        { id: "g1", agentType: "SMS", providerRef: "call-1" },
        r.client
      ),
      null
    );
    assert.equal(
      await resolveGestionRecordingPath(
        { id: "g1", agentType: "VOICE_AI", providerRef: null },
        r.client
      ),
      null
    );
    assert.equal(
      await resolveGestionRecordingPath(
        { id: "g1", agentType: "VOICE_AI", providerRef: "call-1" },
        null
      ),
      null
    );
    assert.deepEqual(r.calls, []);
  });
});
