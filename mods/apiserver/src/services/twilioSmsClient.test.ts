import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { twilioConfigSchema } from "@qcobro/common";
import { TwilioSmsClient, buildSmsStatusCallbackUrl, classifySmsError } from "./twilioSmsClient.js";

describe("TwilioSmsClient", () => {
  it("sends with the restricted API key, never the account's auth token", async () => {
    const settings = twilioConfigSchema.parse({
      accountSid: "AC1",
      authToken: "main-token",
      apiKeySid: "SK1",
      apiKeySecret: "key-secret",
      webhookBaseUrl: "https://qcobro.example.com"
    })!;
    const sms = new TwilioSmsClient(settings);
    const requests: { uri: string; username?: string; password?: string }[] = [];
    const sdk = (sms as unknown as { client: { _httpClient: unknown } }).client;
    sdk._httpClient = {
      request: async (opts: { uri: string; username?: string; password?: string }) => {
        requests.push(opts);
        return { statusCode: 201, body: { sid: "SM1" } };
      }
    };

    const sent = await sms.sendMessage({ from: "+15550000000", to: "+15550000001", body: "Hola" });

    assert.equal(sent.sid, "SM1");
    assert.equal(requests.length, 1);
    assert.match(requests[0]!.uri, /\/Accounts\/AC1\/Messages\.json$/);
    assert.equal(requests[0]!.username, "SK1");
    assert.equal(requests[0]!.password, "key-secret");
  });
});

describe("buildSmsStatusCallbackUrl", () => {
  it("builds the callback URL when a webhookBaseUrl is configured", () => {
    assert.equal(
      buildSmsStatusCallbackUrl("https://qcobro.example.com"),
      "https://qcobro.example.com/api/sms/events"
    );
  });

  it("strips a trailing slash before appending the path", () => {
    assert.equal(
      buildSmsStatusCallbackUrl("https://qcobro.example.com/"),
      "https://qcobro.example.com/api/sms/events"
    );
  });

  it("returns undefined when no webhookBaseUrl is configured", () => {
    assert.equal(buildSmsStatusCallbackUrl(undefined), undefined);
  });
});

describe("classifySmsError", () => {
  it("classifies a 400 invalid-number rejection as DELIVERY_REJECTED", () => {
    const err = classifySmsError({
      status: 400,
      code: 21211,
      message: "Invalid 'To' Phone Number"
    });
    assert.equal(err.kind, "DELIVERY_REJECTED");
  });

  it("classifies a 401 auth failure as SYSTEM_ERROR", () => {
    const err = classifySmsError({ status: 401, code: 20003, message: "Authentication Error" });
    assert.equal(err.kind, "SYSTEM_ERROR");
  });

  it("classifies a 403 permission failure as SYSTEM_ERROR", () => {
    const err = classifySmsError({ status: 403, message: "Permission denied" });
    assert.equal(err.kind, "SYSTEM_ERROR");
  });

  it("classifies a 429 rate limit as SYSTEM_ERROR", () => {
    const err = classifySmsError({ status: 429, message: "Too Many Requests" });
    assert.equal(err.kind, "SYSTEM_ERROR");
  });

  it("classifies a 5xx outage as SYSTEM_ERROR", () => {
    const err = classifySmsError({ status: 503, message: "Service unavailable" });
    assert.equal(err.kind, "SYSTEM_ERROR");
  });

  it("falls back to SYSTEM_ERROR for an unclassifiable error (e.g. a timeout)", () => {
    const err = classifySmsError(new Error("Twilio messages.create timed out"));
    assert.equal(err.kind, "SYSTEM_ERROR");
  });
});
