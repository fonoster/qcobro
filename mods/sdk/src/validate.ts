import { z } from "zod";
import { ValidationError, type FieldError } from "@qcobro/common";

/** Validate `input` against `schema`, throwing a structured {@link ValidationError} on failure. */
export function parse<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown
): z.infer<TSchema> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError(result.error);
  return result.data;
}

/**
 * The {@link ValidationError} a server error carries: a `BAD_REQUEST` whose `data.validation` is
 * the server's `ValidationError.toJSON()`. Each field error keeps its field, code and message.
 * Returns `undefined` for any other error.
 */
export function toValidationError(err: unknown): ValidationError | undefined {
  const data = (err as { data?: { code?: string; validation?: { fieldErrors?: unknown } } } | null)
    ?.data;
  const fieldErrors = data?.validation?.fieldErrors;
  if (data?.code !== "BAD_REQUEST" || !Array.isArray(fieldErrors)) return undefined;
  const issues = (fieldErrors as FieldError[]).map((f) => ({
    code: "custom" as const,
    path: f.field === "root" ? [] : f.field.split("."),
    message: f.message,
    params: { code: f.code },
    input: undefined
  }));
  return new ValidationError(new z.ZodError(issues));
}
