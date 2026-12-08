/**
 * Running one workflow write and deciding, honestly, what happened.
 *
 * The server answers every write with the full record. When it refuses, the
 * screen shows why (STALE, INVALID_STATE, VALIDATION). When no answer arrives
 * at all, the write may or may not have been applied; this module then
 * re-reads the record and reports one of:
 * - `done` (with `confirmedAfterError`): it went through after all;
 * - `not-applied`: the record is exactly as before, so retrying is safe;
 * - `stale`: the record changed in some other way;
 * - `unknown`: the API cannot be reached to check, so the screen must not
 *   encourage a retry until it can.
 */
import { ApiError, applicationsApi, isApiError } from "../api/client";
import type { Application } from "./model";

export type WriteResult =
  | { readonly kind: "done"; readonly app: Application; readonly confirmedAfterError: boolean }
  | { readonly kind: "rejected"; readonly error: ApiError }
  | { readonly kind: "stale"; readonly error: ApiError; readonly current: Application | null }
  | { readonly kind: "not-applied"; readonly error: ApiError }
  | { readonly kind: "unknown"; readonly error: ApiError };

export interface WriteCheck {
  /** The application the write acts on (for a create, the ID being created). */
  readonly id: string;
  /** The version the write was sent with; `null` for a create. */
  readonly expectedVersion: number | null;
  /** Whether a re-read record shows this write's effect. */
  readonly applied: (app: Application) => boolean;
}

export type Reader = (id: string) => Promise<Application>;

function asApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  return new ApiError("BAD_RESPONSE", error instanceof Error ? error.message : String(error));
}

export async function performWrite(
  write: () => Promise<Application>,
  check: WriteCheck,
  read: Reader = (id) => applicationsApi.get(id),
): Promise<WriteResult> {
  try {
    return { kind: "done", app: await write(), confirmedAfterError: false };
  } catch (caught) {
    const error = asApiError(caught);
    if (error.code === "STALE") {
      let current: Application | null;
      try {
        current = await read(check.id);
      } catch {
        current = null;
      }
      return { kind: "stale", error, current };
    }
    if (!error.uncertain) return { kind: "rejected", error };

    // No answer: find out from the record itself.
    let current: Application;
    try {
      current = await read(check.id);
    } catch (readError) {
      const failure = asApiError(readError);
      if (failure.code === "NOT_FOUND" && check.expectedVersion === null) {
        return { kind: "not-applied", error };
      }
      return { kind: "unknown", error };
    }
    if (check.applied(current)) return { kind: "done", app: current, confirmedAfterError: true };
    if (check.expectedVersion !== null && current.version === check.expectedVersion) {
      return { kind: "not-applied", error };
    }
    return {
      kind: "stale",
      error: new ApiError("STALE", "The record changed while the connection was down."),
      current,
    };
  }
}

/** One sentence for the screen, per outcome. */
export function describeFailure(result: Exclude<WriteResult, { kind: "done" }>): string {
  switch (result.kind) {
    case "not-applied":
      return "The connection failed before the API recorded this. Nothing changed, so you can try again.";
    case "unknown":
      return "The connection failed, and the API cannot be reached to check whether this was recorded. Do not repeat it yet: reload once the API is back to see the current state.";
    case "stale":
      return "This record changed after you opened it (for example in another browser). Nothing was overwritten.";
    case "rejected":
      return result.error.message;
  }
}
