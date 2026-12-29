import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ApiError, decodeApplication } from "../api/client";
import type { Application } from "./model";
import english from "../../../messages/en/workflow.json";
import { performWrite, type WriteCheck } from "./write";

const app: Application = decodeApplication(
  JSON.parse(readFileSync(new URL("../api/recorded/published-app.json", import.meta.url), "utf8")),
);
const before: Application = { ...app, version: 3, publishedRevision: null };
const after: Application = { ...app, version: 4, publishedRevision: 1 };

const publishCheck: WriteCheck = {
  id: app.id,
  expectedVersion: 3,
  applied: (current) => current.version === 4 && current.publishedRevision === 1,
};

const lost = () => new ApiError("UNAVAILABLE", "No answer.", { uncertain: true });

describe("performWrite", () => {
  it("returns the server's record on success without re-reading", async () => {
    const read = vi.fn();
    const result = await performWrite(async () => after, publishCheck, read);
    expect(result).toEqual({ kind: "done", app: after, confirmedAfterError: false });
    expect(read).not.toHaveBeenCalled();
  });

  it("reports a conflict with the current record and overwrites nothing", async () => {
    const stale = new ApiError("STALE", "Changed.", { status: 409 });
    const result = await performWrite(
      () => Promise.reject(stale),
      publishCheck,
      async () => after,
    );
    expect(result).toEqual({ kind: "stale", error: stale, current: after });
  });

  it("passes a definite refusal through without re-reading", async () => {
    const refused = new ApiError("VALIDATION", "Fix the fields.", {
      status: 422,
      fieldErrors: { reason: "Too short." },
    });
    const read = vi.fn();
    const result = await performWrite(() => Promise.reject(refused), publishCheck, read);
    expect(result).toEqual({ kind: "rejected", error: refused });
    expect(read).not.toHaveBeenCalled();
  });

  it("confirms a write that was applied before the connection failed", async () => {
    const result = await performWrite(
      () => Promise.reject(lost()),
      publishCheck,
      async () => after,
    );
    expect(result).toMatchObject({ kind: "done", app: after, confirmedAfterError: true });
  });

  it("says a retry is safe only when the record is exactly as before", async () => {
    const result = await performWrite(
      () => Promise.reject(lost()),
      publishCheck,
      async () => before,
    );
    expect(result.kind).toBe("not-applied");
  });

  it("treats any other change as a conflict", async () => {
    const other: Application = { ...before, version: 4 };
    const result = await performWrite(
      () => Promise.reject(lost()),
      publishCheck,
      async () => other,
    );
    expect(result).toMatchObject({ kind: "stale", current: other });
  });

  it("does not encourage a retry while the outcome cannot be checked", async () => {
    const result = await performWrite(
      () => Promise.reject(lost()),
      publishCheck,
      () => Promise.reject(new ApiError("UNAVAILABLE", "Still down.")),
    );
    expect(result.kind).toBe("unknown");
    expect(english.write[result.kind as "unknown"]).toMatch(/Do not repeat it yet/);
  });

  it("knows a lost create did not happen when the ID does not exist", async () => {
    const result = await performWrite(
      () => Promise.reject(lost()),
      { id: "new-icon", expectedVersion: null, applied: () => true },
      () => Promise.reject(new ApiError("NOT_FOUND", "No such application.", { status: 404 })),
    );
    expect(result.kind).toBe("not-applied");
  });
});
