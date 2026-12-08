/**
 * Contract mapping against responses recorded from the real API, and error
 * handling with a stubbed `fetch`. These tests check the mapping only; the
 * live integration is verified separately against a running API.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiUrl,
  applicationsApi,
  decodeApplication,
  decodePage,
  decodeSummary,
  sourcesApi,
} from "./client";
import { API_BASE_URL } from "./config";

const recorded = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./recorded/${name}.json`, import.meta.url), "utf8"));

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function stubFetch(...responses: (Response | Error)[]) {
  const fetchMock = vi.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error("unexpected request");
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("decoding recorded responses", () => {
  it("maps a published application with its server-recorded history", () => {
    const app = decodeApplication(recorded("published-app"));
    expect(app).toMatchObject({
      id: "contract-gate",
      kind: "icon",
      version: 4,
      publishedRevision: 1,
      currentRevision: 1,
      currentStatus: "published",
      createdBy: "local-dev",
    });
    expect(app.history.map((event) => event.kind)).toEqual([
      "created",
      "saved",
      "submitted",
      "approved",
      "published",
    ]);
    // The audit identity is the API's local development identity, not a person.
    expect(new Set(app.history.map((event) => event.by.name))).toEqual(new Set(["local-dev"]));
    const artwork = app.revisions[0]?.fields.artwork;
    expect(artwork?.origin.type).toBe("svg-import");
    expect(artwork?.origin.source.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("maps a list page", () => {
    const page = decodePage(recorded("list"), decodeSummary);
    expect(page).toMatchObject({ page: 0, size: 5, totalItems: 1, totalPages: 1 });
    expect(page.items[0]).toMatchObject({ id: "contract-gate", revision: 1, status: "published" });
  });

  it("refuses a record whose shape changed instead of showing it half-formed", () => {
    const broken = { ...(recorded("published-app") as object), currentStatus: "archived" };
    expect(() => decodeApplication(broken)).toThrow(
      expect.objectContaining({ code: "BAD_RESPONSE" }),
    );
    const noRevisions = { ...(recorded("published-app") as object), revisions: [] };
    expect(() => decodeApplication(noRevisions)).toThrow(ApiError);
  });
});

describe("requests", () => {
  it("sends the exact revision and expected version with every write", async () => {
    const fetchMock = stubFetch(json(200, recorded("published-app")));
    await applicationsApi.approve(
      { assetId: "contract-gate", revision: 2, expectedVersion: 7 },
      "",
    );
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/api/applications/contract-gate/revisions/2/approve`);
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(JSON.parse(String(init.body))).toEqual({ expectedVersion: 7, note: "" });
  });

  it("starts a new revision from the named one", async () => {
    const fetchMock = stubFetch(json(201, recorded("published-app")));
    await applicationsApi.startRevision({ assetId: "a-b", revision: 2, expectedVersion: 9 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/api/applications/a-b/revisions`);
    expect(JSON.parse(String(init.body))).toEqual({ expectedVersion: 9, from: 2 });
  });

  it("passes queue filters and pagination as query parameters, leaving out empty ones", () => {
    expect(apiUrl("/api/applications", { q: "", kind: "icon", page: 2, size: 20 })).toBe(
      `${API_BASE_URL}/api/applications?kind=icon&page=2&size=20`,
    );
  });
});

describe("errors", () => {
  it("keeps the server's conflict", async () => {
    stubFetch(json(409, recorded("stale")));
    const error = await applicationsApi
      .saveDraft({ assetId: "contract-gate", revision: 1, expectedVersion: 0 }, {} as never)
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "STALE", status: 409, uncertain: false });
  });

  it("keeps field errors for the form", async () => {
    stubFetch(json(422, recorded("validation")));
    const error = await applicationsApi
      .requestChanges({ assetId: "contract-gate", revision: 1, expectedVersion: 1 }, "short")
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "VALIDATION", status: 422 });
    expect((error as ApiError).fieldErrors.reason).toMatch(/at least 10 characters/);
  });

  it("marks a write without an answer as uncertain, and a read as not", async () => {
    stubFetch(new TypeError("Failed to fetch"), new TypeError("Failed to fetch"));
    const write = await applicationsApi
      .publish({ assetId: "x-y", revision: 1, expectedVersion: 1 })
      .catch((e: unknown) => e);
    expect(write).toMatchObject({ code: "UNAVAILABLE", status: null, uncertain: true });
    const read = await applicationsApi.get("x-y").catch((e: unknown) => e);
    expect(read).toMatchObject({ code: "UNAVAILABLE", uncertain: false });
  });

  it("treats a gateway error on a write as uncertain", async () => {
    stubFetch(new Response("<html>Bad gateway</html>", { status: 502 }));
    const error = await applicationsApi
      .publish({ assetId: "x-y", revision: 1, expectedVersion: 1 })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "UNAVAILABLE", status: 502, uncertain: true });
  });

  it("reports a non-JSON success body as a bad response", async () => {
    stubFetch(new Response("<html>Some other server</html>", { status: 200 }));
    const error = await applicationsApi.get("x-y").catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "BAD_RESPONSE" });
  });

  it("lets a cancelled request stay cancelled", async () => {
    stubFetch(new DOMException("Aborted", "AbortError"));
    const error = await applicationsApi.get("x-y").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DOMException);
  });
});

describe("source conversion", () => {
  it("maps the API's conversion of a stored file", async () => {
    stubFetch(json(200, recorded("conversion")));
    const result = await sourcesApi.convert("f".repeat(64), "icon");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.artwork.kind).toBe("icon");
      expect(result.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("keeps the importer's findings when the API refuses the artwork", async () => {
    stubFetch(
      json(200, {
        ok: false,
        issues: [{ code: "unsupported-element", message: "Curves are not supported.", line: 4 }],
        notes: [],
      }),
    );
    const result = await sourcesApi.convert("f".repeat(64), "icon");
    expect(result).toEqual({
      ok: false,
      issues: [
        {
          code: "unsupported-element",
          message: "Curves are not supported.",
          fix: undefined,
          element: undefined,
          attribute: undefined,
          line: 4,
        },
      ],
      notes: [],
    });
  });
});
