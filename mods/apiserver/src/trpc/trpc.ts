import { initTRPC, TRPCError } from "@trpc/server";
import { z } from "zod";
import { ValidationError } from "@qcobro/common";
import type { Context } from "./context.js";

/**
 * The field errors of a validation failure: an input schema's ZodError, or a ValidationError a
 * procedure raised after its schema passed (see `asBadRequest`).
 */
function validationOf(cause: unknown) {
  if (cause instanceof ValidationError) return cause.toJSON();
  if (cause instanceof z.ZodError) return new ValidationError(cause).toJSON();
  return undefined;
}

const t = initTRPC.context<Context>().create({
  // Surface a machine-readable category on every error so clients can branch
  // on the failure type without parsing message strings, and the field errors of a
  // validation failure.
  errorFormatter({ shape, error }) {
    const validation = error.code === "BAD_REQUEST" ? validationOf(error.cause) : undefined;
    return {
      ...shape,
      data: {
        ...shape.data,
        category: error.code,
        ...(validation ? { validation } : {})
      }
    };
  }
});

export const router = t.router;
export const publicProcedure = t.procedure;

/** Requires an authenticated user. Narrows `user` and `token` to non-null. */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user || !ctx.token) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({ ctx: { ...ctx, user: ctx.user, token: ctx.token } });
});

/**
 * Requires an authenticated user with an active workspace they belong to.
 * Narrows `ctx.workspace` to non-null for downstream procedures.
 */
export const workspaceProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!ctx.workspace) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "No active workspace; the user is not a member of the requested workspace"
    });
  }
  return next({ ctx: { ...ctx, workspace: ctx.workspace } });
});

const ADMIN_ROLES = new Set(["WORKSPACE_OWNER", "WORKSPACE_ADMIN"]);

/** Requires the caller to be an owner or admin of the active workspace. */
export const adminProcedure = workspaceProcedure.use(({ ctx, next }) => {
  if (!ADMIN_ROLES.has(ctx.workspace.role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Requires workspace owner or admin role"
    });
  }
  return next();
});

/**
 * Requires the caller to be the owner of the active workspace. Reserved for
 * irreversible actions (e.g. deleting the workspace) that an admin must not perform.
 */
export const ownerProcedure = workspaceProcedure.use(({ ctx, next }) => {
  if (ctx.workspace.role !== "WORKSPACE_OWNER") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Requires workspace owner role"
    });
  }
  return next();
});
