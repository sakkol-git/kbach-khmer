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
  studioApi,
} from "./client";
import { API_BASE_URL } from "./config";
import { listPublicAssets } from "./public";

const recorded = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./recorded/${name}.json`, import.meta.url), "utf8"));

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", Date: new Date().toUTCString() },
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
      version: 5,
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
      "culturally-approved",
      "published",
    ]);
    expect(app.revisions[0]?.culturalReview).toMatchObject({
      decision: "approved",
      reviewerName: "Test cultural reviewer",
      reviewedOn: "2026-12-28",
      claims: [
        { claim: 1, decision: "accepted", note: null },
        { claim: 2, decision: "disputed" },
      ],
    });
    expect(app.revisions[0]?.fields.culturalClaims[0]).toEqual({
      kind: "documented",
      statement: "Contract claim, accepted.",
      source: "Test source, p. 1",
      scope: "Contract tests",
    });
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

  it("reads a row's drawing for its preview, and keeps the row without one", () => {
    const [row] = (recorded("list") as { items: Record<string, unknown>[] }).items;
    // Recorded before the API sent drawings with list rows.
    expect(decodeSummary(row)).toMatchObject({ color: "", drawing: null });
    const drawing = {
      width: 24,
      height: 24,
      shapes: [{ type: "circle", cx: 12, cy: 12, r: 4 }],
    };
    expect(decodeSummary({ ...row, color: "#123456", drawing })).toMatchObject({
      color: "#123456",
      drawing,
    });
    expect(decodeSummary({ ...row, drawing: { width: 24, shapes: "path" } }).drawing).toBeNull();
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
    expect(
      apiUrl(API_BASE_URL, "/api/applications", { q: "", kind: "icon", page: 2, size: 20 }),
    ).toBe(`${API_BASE_URL}/api/applications?kind=icon&page=2&size=20`);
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
    // This recorded answer comes from an API that did not send codes yet.
    expect((error as ApiError).fieldErrorCodes).toEqual({});
  });

  it("reads the kind of each field problem, and ignores a kind it does not know", async () => {
    stubFetch(
      json(422, {
        code: "VALIDATION",
        message: "Check the highlighted fields.",
        fieldErrors: { id: "This ID is already used.", color: "New rule." },
        fieldErrorCodes: { id: "TAKEN", color: "SOMETHING_NEW" },
      }),
    );
    const error = await applicationsApi
      .requestChanges({ assetId: "contract-gate", revision: 1, expectedVersion: 1 }, "short")
      .catch((e: unknown) => e);
    expect((error as ApiError).fieldErrorCodes).toEqual({ id: "TAKEN" });
    expect((error as ApiError).fieldErrors.color).toBe("New rule.");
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

  it("limits the wait for a read, and never for a write", async () => {
    const limit = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(AbortSignal.abort(new DOMException("Too slow.", "TimeoutError")));
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      init.signal?.throwIfAborted();
      return json(500, {});
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(applicationsApi.get("a")).rejects.toMatchObject({
      code: "UNAVAILABLE",
      uncertain: false,
    });
    await expect(studioApi.signOut()).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock.mock.calls[1]?.[1].signal).toBeNull();
    limit.mockRestore();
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

describe("Studio sessions", () => {
  const guest = { id: "a2afb9b3-3058-4076-98a8-de0ea4847ec3", displayName: "Guest" };
  const session = {
    mode: "meakea",
    member: null,
    csrfToken: "initial",
  };

  it("sends only the browser ticket, rotates CSRF and keeps public reads anonymous", async () => {
    const ticket = { code: "one-use", appId: "studio" };
    const member = { ...guest, roles: ["ADMIN"] as const, active: true };
    const target = {
      ...guest,
      id: "e9731dfc-81a5-4d1f-8157-f3983dded066",
      active: false,
      roles: ["DESIGNER"] as const,
    };
    const request = stubFetch(
      json(200, session),
      json(200, { ...session, member, csrfToken: "rotated" }),
      json(200, target),
      json(200, { items: [], page: 0, size: 2, totalItems: 0, totalPages: 0 }),
      new Response(null, { status: 204 }),
    );

    await studioApi.session();
    expect((await studioApi.signInFromMeakea(ticket)).member).toEqual(member);
    expect(await studioApi.saveMember(target)).toEqual(target);
    await listPublicAssets({ page: 0, size: 2 });
    await studioApi.signOut();

    const calls = request.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url]) => url.slice(API_BASE_URL.length))).toEqual([
      "/api/studio/session",
      "/api/studio/callback",
      `/api/studio/members/${target.id}`,
      "/api/public/assets?page=0&size=2",
      "/api/studio/logout",
    ]);
    const options = calls.map(([, init]) => init);
    expect(options.map((init) => init.credentials)).toEqual([
      "include",
      "include",
      "include",
      "omit",
      "include",
    ]);
    expect(options.map((init) => new Headers(init.headers).get("X-CSRF-TOKEN"))).toEqual([
      null,
      "initial",
      "rotated",
      null,
      "rotated",
    ]);
    expect(JSON.parse(String(options[1]?.body))).toEqual(ticket);
    expect(JSON.parse(String(options[2]?.body))).toEqual({
      displayName: guest.displayName,
      active: false,
      roles: ["DESIGNER"],
    });
  });

  it("rejects a missing CSRF token or a malformed role and never assumes access", async () => {
    stubFetch(
      json(200, { ...session, csrfToken: null }),
      json(200, { ...session, member: { ...guest, roles: ["CLIENT"], active: true } }),
      json(200, { ...session, mode: "unknown" }),
    );
    for (let i = 0; i < 3; i++) {
      await expect(studioApi.session()).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    }
  });

  it("finishes a MEAKEA launch with the code alone", async () => {
    const live = session;
    const member = { ...guest, roles: ["DESIGNER"], active: true };
    const request = stubFetch(
      json(200, live),
      json(200, { ...live, member, csrfToken: "rotated" }),
      json(200, live),
    );
    await studioApi.session();
    const ticket = { code: "mk_sso_1", appId: "app" };
    expect((await studioApi.signInFromMeakea(ticket)).member).toEqual(member);
    const [url, init] = request.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/api/studio/callback`);
    expect(JSON.parse(String(init.body))).toEqual(ticket);
    await expect(studioApi.signInFromMeakea(ticket)).rejects.toMatchObject({
      code: "BAD_RESPONSE",
    });
  });

  it("signs in with a scanned code and uses the new protection token", async () => {
    const member = { ...guest, roles: ["DESIGNER"], active: true };
    const code = {
      id: "request",
      link: "meakea://auth/qr?requestId=request",
      expiresInSeconds: 90,
    };
    const request = stubFetch(
      json(200, session),
      json(200, code),
      json(200, { state: "waiting", session: null }),
      json(200, { state: "confirmed", session: { ...session, member, csrfToken: "rotated" } }),
      new Response(null, { status: 204 }),
      json(200, { ...code, link: "javascript:alert(1)" }),
      json(200, { state: "confirmed", session: null }),
    );
    await studioApi.session();
    expect(await studioApi.startQr()).toEqual(code);
    expect(await studioApi.checkQr(code.id)).toEqual({ state: "waiting" });
    expect(await studioApi.checkQr(code.id)).toEqual({ state: "confirmed" });
    await studioApi.signOut();
    const tokens = (request.mock.calls as unknown as [string, RequestInit][]).map(([, init]) =>
      new Headers(init.headers).get("X-CSRF-TOKEN"),
    );
    expect(tokens).toEqual([null, "initial", "initial", "initial", "rotated"]);

    await expect(studioApi.startQr()).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    await expect(studioApi.checkQr(code.id)).rejects.toMatchObject({ code: "BAD_RESPONSE" });
  });

  it("does not replay an unauthorized upload or a denied review", async () => {
    const request = stubFetch(
      json(200, session),
      json(401, { code: "UNAUTHENTICATED", message: "Sign in." }),
      json(403, { code: "FORBIDDEN", message: "Access denied." }),
    );
    await studioApi.session();
    await expect(sourcesApi.upload(new Uint8Array([42]), "test.svg")).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      applicationsApi.approve({ assetId: "test-art", revision: 1, expectedVersion: 1 }, ""),
    ).rejects.toMatchObject({ status: 403 });
    expect(request).toHaveBeenCalledTimes(3);
    for (const [, init] of (request.mock.calls as unknown as [string, RequestInit][]).slice(1)) {
      expect(new Headers(init.headers).get("X-CSRF-TOKEN")).toBe("initial");
    }
  });
});
