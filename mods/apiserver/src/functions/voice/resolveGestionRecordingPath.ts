import { getLogger } from "@fonoster/logger";
import type { VoiceCallRecordsClient } from "@qcobro/common";
import { callRecordHasRecording } from "./callRecordTranscript.js";

const logger = getLogger({ service: "gestion-recording", filePath: import.meta.url });

const VOICE_AGENT_TYPES = new Set(["VOICE_AI", "VOICE_PRERECORDED"]);

/**
 * The console path that plays a gestión's recording (`/api/gestiones/<id>/recording`), or
 * null. Only a voice gestión with a `providerRef` can have one, and only when its call record
 * (one lookup) carries a recording the redacted copy doesn't withhold. A record that isn't
 * found, or a failed lookup, is null too: the console then shows its "no recording" panel.
 * A failed lookup is logged as an error, since nothing else tells it from a missing recording.
 */
export async function resolveGestionRecordingPath(
  gestion: { id: string; agentType: string; providerRef: string | null },
  callRecords: Pick<VoiceCallRecordsClient, "getRecord"> | null
): Promise<string | null> {
  if (!callRecords || !gestion.providerRef || !VOICE_AGENT_TYPES.has(gestion.agentType)) {
    return null;
  }
  try {
    const record = await callRecords.getRecord(gestion.providerRef);
    return callRecordHasRecording(record) ? `/api/gestiones/${gestion.id}/recording` : null;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // The records API answers 404 (no record) or 410 (erased); anything else is a failure.
    const status = (err as { status?: unknown } | null | undefined)?.status;
    if (status === 404 || status === 410) {
      logger.verbose(`no call record for gestión ${gestion.id}: ${message}`);
    } else {
      logger.error(`call record lookup failed for gestión ${gestion.id}: ${message}`);
    }
    return null;
  }
}
