import { z } from "zod";
import { ValidationError } from "@qcobro/common";

/**
 * Builds a {@link ValidationError} for a business-rule rejection (e.g. an
 * immutable field changed, a cross-workspace reference) so the API surfaces
 * the same structured, field-level shape as schema validation failures.
 */
export function businessError(field: string, message: string): ValidationError {
  const issue = {
    code: "custom",
    path: field ? [field] : [],
    message
  } as z.core.$ZodIssue;
  return new ValidationError(new z.ZodError([issue]));
}

/**
 * Builds a {@link ValidationError} whose field errors carry QCobro's own codes (e.g.
 * `EMPTY_REMOVE`), for a call rejected after its input schema passed.
 */
export function codedError(errors: { field: string; code: string; message: string }[]) {
  const issues = errors.map(
    ({ field, code, message }) =>
      ({
        code: "custom",
        path: field ? field.split(".") : [],
        message,
        params: { code }
      }) as z.core.$ZodIssue
  );
  return new ValidationError(new z.ZodError(issues));
}
