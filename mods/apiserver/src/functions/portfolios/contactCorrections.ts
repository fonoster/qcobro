import { normalizePhoneE164, type ContactCorrections } from "@qcobro/common";

/**
 * What a row may write over an account's hand-corrected contact fields. A correction stays while
 * the file sends the value it had before it, or none; any other value wins and ends it.
 */
export function applyContactCorrections(
  corrections: ContactCorrections,
  incoming: { fullName: string; phone: string | null; email: string | null }
) {
  const write: ContactCorrections = { ...incoming };
  const contactCorrections: ContactCorrections = { ...corrections };
  for (const field of Object.keys(corrections) as (keyof ContactCorrections)[]) {
    const recorded = corrections[field];
    const before =
      field === "phone" && recorded ? (normalizePhoneE164(recorded) ?? recorded) : recorded;
    if (incoming[field] === null || incoming[field] === before) delete write[field];
    else delete contactCorrections[field];
  }
  return { ...write, contactCorrections };
}
