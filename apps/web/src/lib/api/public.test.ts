/**
 * The public catalog's mapping, against a response recorded from the real
 * public endpoint, plus failure handling with a stubbed `fetch`.
 */
import { readFileSync } from "node:fs";
import { renderIcon } from "kbach-khmer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasPackageExport, isCulturallyReviewed } from "../catalog";
import { ApiError } from "./client";
import { API_BASE_URL } from "./config";
import { getPublicAsset, listPublicAssets, publicEntry, publicFailure } from "./public";

const recorded = JSON.parse(
  readFileSync(new URL("./recorded/public-asset.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("publicEntry", () => {
  it("maps the published revision for rendering and export", () => {
    const entry = publicEntry(recorded);
    expect(entry).toMatchObject({
      id: "contract-gate",
      kind: "icon",
      nameEn: "Contract gate",
      nameKm: null,
      importPath: null,
      exportName: null,
      publication: { revision: "r1", record: "contract-gate/r1" },
    });
    expect(entry.asset.revision).toBe("r1");
    expect(entry.asset.review.status).toBe("not-reviewed");
    // The library renders exactly the published geometry.
    expect(renderIcon(entry.kind === "icon" ? entry.asset : (null as never)).svg).toContain("<svg");
  });

  it("offers an import only when the package has this exact revision", () => {
    const released = {
      id: "contract-gate",
      revision: "r1",
      since: "0.1.0",
      importPath: "kbach-khmer/assets/contract-gate",
      exportName: "contractGate",
    };
    const same = publicEntry(recorded, [released]);
    expect(hasPackageExport(same)).toBe(true);
    expect(same.importPath).toBe("kbach-khmer/assets/contract-gate");
    expect(same.release).toEqual({ revision: "r1", since: "0.1.0" });

    // The catalog moved on, or the package has another asset only.
    const older = publicEntry(recorded, [{ ...released, revision: "r0" }]);
    expect(hasPackageExport(older)).toBe(false);
    expect(older.release).toEqual({ revision: "r0", since: "0.1.0" });
    const other = publicEntry(recorded, [{ ...released, id: "other" }]);
    expect(hasPackageExport(other)).toBe(false);
    expect(other.release).toBeNull();
  });

  it("shows a cultural approval only when the API recorded one", () => {
    const entry = publicEntry(recorded);
    expect(entry.publication?.culturallyReviewedOn).toBe("2026-12-28");
    expect(isCulturallyReviewed(entry)).toBe(true);
    expect(JSON.stringify(recorded)).not.toMatch(/Test cultural reviewer|Recorded for contract/);

    const publication = { ...(recorded.publication as object), culturalReview: "not-reviewed" };
    const older = publicEntry({ ...recorded, publication });
    expect(isCulturallyReviewed(older)).toBe(false);
  });

  it("shows accepted claims only, and none from an older API", () => {
    expect(publicEntry(recorded).culturalClaims).toEqual([
      {
        kind: "documented",
        statement: "Contract claim, accepted.",
        source: "Test source, p. 1",
        scope: "Contract tests",
      },
    ]);
    expect(JSON.stringify(recorded)).not.toMatch(/disputed|permission/i);
    expect(publicEntry({ ...recorded, culturalClaims: undefined }).culturalClaims).toEqual([]);
  });

  it("carries no workflow records to visitors", () => {
    const entry = publicEntry(recorded) as unknown as Record<string, unknown>;
    for (const key of ["history", "revisions", "events", "version", "fields"]) {
      expect(entry, key).not.toHaveProperty(key);
    }
    expect(JSON.stringify(recorded)).not.toMatch(/"history"|"revisions"|"comment"/);
  });

  it("refuses a definition the library does not accept", () => {
    const broken = { ...recorded, asset: { ...(recorded.asset as object), shapes: "none" } };
    expect(() => publicEntry(broken)).toThrow(expect.objectContaining({ code: "BAD_RESPONSE" }));
  });

  it("refuses a definition for a different ID", () => {
    expect(() => publicEntry({ ...recorded, id: "other-icon" })).toThrow(
      expect.objectContaining({ code: "BAD_RESPONSE" }),
    );
  });
});

describe("public requests", () => {
  it("treats an unpublished ID as not found", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ code: "NOT_FOUND", message: "No published asset." }, { status: 404 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    expect(await getPublicAsset("draft-only")).toBeNull();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/api/public/assets/draft-only`);
    expect(init.cache).toBe("no-store");
  });

  it("reports an outage when the server never answers", async () => {
    const limit = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(AbortSignal.abort(new DOMException("Too slow.", "TimeoutError")));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => init.signal?.throwIfAborted()),
    );
    await expect(listPublicAssets({ page: 0, size: 24 })).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
    limit.mockRestore();
  });

  it("reports an outage instead of an empty catalog", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    await expect(listPublicAssets({ page: 0, size: 24 })).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
  });

  it("maps a page of published assets", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ items: [recorded], page: 0, size: 24, totalItems: 1, totalPages: 1 }),
      ),
    );
    const page = await listPublicAssets({ q: "gate", kind: "icon", page: 0, size: 24 });
    expect(page.totalItems).toBe(1);
    expect(page.items.map((item) => item.id)).toEqual(["contract-gate"]);
  });

  it("searches for the words between zero-width spaces", async () => {
    const request = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ items: [], page: 0, size: 24, totalItems: 0, totalPages: 0 }),
    );
    vi.stubGlobal("fetch", request);
    await listPublicAssets({ q: "ក្បាច់\u200bផ្កា" });
    const url = new URL(request.mock.calls[0]![0], "http://localhost");
    expect(url.searchParams.get("q")).toBe("ក្បាច់ ផ្កា");
  });

  it.each([
    ["lotus", "lotus"],
    [null, null],
    [undefined, null],
  ])("reads the closest search %s", async (closestSearch, expected) => {
    const none = { items: [], page: 0, size: 24, totalItems: 0, totalPages: 0, closestSearch };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(none)),
    );
    expect((await listPublicAssets({ q: "lotos" })).closestSearch).toBe(expected);
  });

  describe("keeps a list for a minute", () => {
    const answer = (total: number, date?: number) =>
      Response.json(
        { items: [], page: 0, size: 24, totalItems: total, totalPages: 1 },
        date === undefined ? {} : { headers: { date: new Date(date).toUTCString() } },
      );
    /** The kept list, then what the API answers when it is asked again. */
    function stub(kept: Response) {
      const fetchMock = vi.fn().mockResolvedValueOnce(kept).mockResolvedValue(answer(2));
      vi.stubGlobal("fetch", fetchMock);
      return fetchMock;
    }

    it("uses a recent list", async () => {
      const fetchMock = stub(answer(1, Date.now() - 90_000));
      expect((await listPublicAssets({ page: 0, size: 24 })).totalItems).toBe(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ next: { revalidate: 60 } });
    });

    it.each([
      ["an old list", Date.now() - 600_000],
      ["a list of unknown age", undefined],
    ])("asks the API again instead of showing %s", async (_, date) => {
      const fetchMock = stub(answer(1, date));
      expect((await listPublicAssets({ page: 0, size: 24 })).totalItems).toBe(2);
      expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ cache: "no-store" });
    });
  });
});

describe("publicFailure", () => {
  it("shows the API's sentence, but not the text of an unexpected error", () => {
    expect(publicFailure(new ApiError("UNAVAILABLE", "Not reached."))).toEqual({
      code: "UNAVAILABLE",
      message: "Not reached.",
    });
    expect(publicFailure(new TypeError("x is undefined"))).toEqual({
      code: "BAD_RESPONSE",
      message: "The API answered unexpectedly.",
    });
  });
});
