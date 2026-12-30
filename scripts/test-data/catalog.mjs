/**
 * A small public catalog for testing releases, in the API's response format.
 * Synthetic test shapes only: NOT Khmer artwork, and never released.
 */
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const SIZES = { default: 48, min: 16, max: 256 };

/** One published asset as `GET /api/public/assets` returns it. */
function published({ id, kind, revision, drawing, approved = true, ...fields }) {
  const record = `${id}/${revision}`;
  const sourceSha256 = createHash("sha256").update(record).digest("hex");
  const publishedAt = "2026-12-29T10:20:00.123456Z";
  return {
    id,
    kind,
    revision,
    nameEn: "Release test shape",
    nameKm: null,
    summary: "",
    purpose: kind === "icon" ? "functional" : null,
    creator: "Test designer",
    source: "Drawn for testing",
    reuseTerms: "Test only",
    color: "#7a2e1f",
    publishedAt,
    importPath: null,
    asset: {
      schemaVersion: 1,
      kind,
      id,
      revision,
      label: "Release test shape",
      ...drawing,
      color: { default: "#7a2e1f" },
      provenance: {
        kind: "catalog-publication",
        publication: record,
        sourceSha256,
        publishedAt,
        note: "Test publication.",
      },
      review: { status: "not-reviewed" },
    },
    publication: {
      record,
      sourceSha256,
      converter: "kbach-khmer-svg-import/1",
      workflowReview: { approvedAt: publishedAt, scope: "Test review." },
      culturalReview: approved ? "approved" : "not-reviewed",
      culturallyReviewedOn: approved ? "2026-12-28" : null,
    },
    ...fields,
  };
}

export function testBorder(revision = "r1", fields = {}) {
  // Each revision draws taller peaks, so its output differs from the last.
  const peak = 6 - Number(revision.slice(1));
  return published({
    id: "test-zigzag",
    kind: "horizontal-border",
    revision,
    drawing: {
      repeatUnit: { width: 48, height: 16 },
      shapes: [
        { type: "rect", x: 0, y: 0, width: 48, height: 2 },
        {
          type: "polygon",
          points: [
            [0, 14],
            [12, peak],
            [24, 14],
            [36, peak],
            [48, 14],
            [48, 16],
            [0, 16],
          ],
        },
      ],
      motifSize: SIZES,
    },
    ...fields,
  });
}

export function testIcon(revision = "r1", fields = {}) {
  return published({
    id: "test-gate",
    kind: "icon",
    revision,
    drawing: {
      grid: 24,
      shapes: [
        { type: "rect", x: 4, y: 11, width: 3, height: 9 },
        { type: "circle", cx: 12, cy: 15, r: 2 },
      ],
      purpose: "functional",
      size: { default: 24, min: 16, max: 256 },
    },
    ...fields,
  });
}

export function testPattern(revision = "r1", fields = {}) {
  return published({
    id: "test-lattice",
    kind: "repeating-pattern",
    revision,
    drawing: {
      repeatUnit: { width: 24, height: 16 },
      shapes: [
        {
          type: "polygon",
          points: [
            [12, 0],
            [24, 8],
            [12, 16],
            [0, 8],
          ],
        },
      ],
      motifSize: { default: 48, min: 16, max: 256 },
    },
    ...fields,
  });
}

export function testLoader(revision = "r1", fields = {}) {
  const dot = (cx, phase) => ({
    shapes: [{ type: "circle", cx, cy: 8, r: 6 }],
    step: true,
    motions: [{ type: "trail", from: 0.2, phase, times: 1 }],
  });
  return published({
    id: "test-dots",
    kind: "loader",
    revision,
    drawing: {
      area: { width: 32, height: 16 },
      parts: [dot(8, 0), dot(24, 0.5)],
      duration: { default: 1600, min: 800, max: 4800 },
      size: { default: 64, min: 16, max: 512 },
    },
    ...fields,
  });
}

/** Serve `items()` like the public list, one asset per page to exercise paging. */
export async function serveCatalog(items, mode = "disabled") {
  const server = createServer((request, response) => {
    const { pathname, searchParams } = new URL(request.url, "http://localhost");
    response.setHeader("Content-Type", "application/json");
    if (pathname === "/api/studio/session") {
      response.end(JSON.stringify({ mode }));
      return;
    }
    if (pathname !== "/api/public/assets") {
      response.statusCode = 404;
      response.end("{}");
      return;
    }
    const review = searchParams.get("culturalReview");
    const matching = items().filter((i) => !review || i.publication.culturalReview === review);
    const page = Number(searchParams.get("page") ?? 0);
    response.end(
      JSON.stringify({
        items: matching.slice(page, page + 1),
        page,
        size: 1,
        totalItems: matching.length,
        totalPages: matching.length,
      }),
    );
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((done) => {
        server.close(done);
        server.closeAllConnections();
      }),
  };
}
