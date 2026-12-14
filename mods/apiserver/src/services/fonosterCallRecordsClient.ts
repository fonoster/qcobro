import { getLogger } from "@fonoster/logger";
import * as SDK from "@fonoster/sdk";
import type { FonosterConfig, VoiceCallRecord, VoiceCallRecordsClient } from "@qcobro/common";
import { isAuthTokenFailure } from "./fonosterAuthErrors.js";

const logger = getLogger({ service: "fonoster-call-records-client", filePath: import.meta.url });

type FonosterSettings = NonNullable<FonosterConfig>;

/** The subset of `SDK.CallRecords` QCobro uses — the seam tests inject a fake through. */
export type CallRecordsApi = Pick<SDK.CallRecords, "getRecord" | "getRecording">;

export type CreateCallRecordsApi = (settings: FonosterSettings) => Promise<CallRecordsApi>;

/** Logs in with the workspace API key and hands back a `CallRecords` client. */
async function loginAndCreateCallRecordsApi(settings: FonosterSettings): Promise<CallRecordsApi> {
  const client = new SDK.Client({
    accessKeyId: settings.accessKeyId,
    ...(settings.endpoint ? { endpoint: settings.endpoint } : {})
  } as ConstructorParameters<typeof SDK.Client>[0]);
  await client.loginWithApiKey(settings.apiKey, settings.apiSecret);
  return new SDK.CallRecords(client);
}

/**
 * Fonoster call records through the SDK's `CallRecords` (the HTTP records API), with the same
 * workspace credentials as the outbound call client. Always reads the redacted copy: neither
 * method ever passes `original`. The login is memoized once it succeeds and retried on the
 * next call after a failure. `CallRecords` refreshes an expired access token by itself, but
 * only while its refresh token is good (24 h by default); after that {@link withRelogin}
 * replaces the login.
 */
export class FonosterCallRecordsClient implements VoiceCallRecordsClient {
  private recordsPromise: Promise<CallRecordsApi> | null = null;

  constructor(
    private readonly settings: FonosterSettings,
    private readonly createApi: CreateCallRecordsApi = loginAndCreateCallRecordsApi
  ) {}

  private records(): Promise<CallRecordsApi> {
    if (!this.recordsPromise) {
      this.recordsPromise = this.createApi(this.settings).catch((err) => {
        this.recordsPromise = null;
        throw err;
      });
    }
    return this.recordsPromise;
  }

  /**
   * Runs `read`; if it fails because the session is no longer good, logs in again and runs it
   * once more. Safe to repeat because both methods only read. The second attempt's error, like
   * a failed login's, propagates.
   *
   * This client is a shared singleton (see `trpc/context.ts`), so the memoized login is dropped
   * only if it is still the one this call used: a concurrent call may already have replaced it,
   * and then the retry uses that newer login.
   */
  private async withRelogin<T>(read: (records: CallRecordsApi) => Promise<T>): Promise<T> {
    const usedRecordsPromise = this.records();
    const records = await usedRecordsPromise;
    try {
      return await read(records);
    } catch (err) {
      if (!isAuthTokenFailure(err)) throw err;
      if (this.recordsPromise === usedRecordsPromise) {
        logger.warn(
          `Fonoster client session invalid — logging in again: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        this.recordsPromise = null;
      }
      return read(await this.records());
    }
  }

  async getRecord(callRef: string): Promise<VoiceCallRecord> {
    return (await this.withRelogin((records) =>
      records.getRecord(callRef)
    )) as unknown as VoiceCallRecord;
  }

  async getRecording(callRef: string): Promise<{ data: ArrayBuffer; contentType: string }> {
    const { data, contentType } = await this.withRelogin((records) =>
      records.getRecording(callRef)
    );
    return { data, contentType };
  }
}
