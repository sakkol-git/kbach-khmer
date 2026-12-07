import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderIcon } from "kbach-khmer";
import { importSvg } from "kbach-khmer-svg-import";
import { describe, expect, it } from "vitest";
import { CATALOG, DEFAULT_FILTERS, catalogWith, filterCatalog, reviewCounts } from "../catalog";
import {
  EMPTY_FIELDS,
  EMPTY_STATE,
  WorkflowError,
  approveRevision,
  createDraft,
  findAsset,
  latestChangeRequest,
  latestRevision,
  nextActor,
  parseState,
  publicRevisions,
  publishQueue,
  publishRevision,
  requestChanges,
  reviewQueue,
  saveDraft,
  startRevision,
  submissionErrors,
  submitRevision,
  suggestId,
  type Actor,
  artworkKey,
  releaseQueue,
  reviewableRevision,
  type AssetFields,
  type Target,
  type WorkflowState,
} from "./model";
import { findPublicDemoEntry, publicDemoEntries } from "./public";
import { applyImport } from "./importArtwork";
import { GEOMETRY_SAMPLES, sampleArtwork } from "./samples";

const designer: Actor = { role: "designer", name: "Demo designer" };
const reviewer: Actor = { role: "reviewer", name: "Demo reviewer" };
const publisher: Actor = { role: "publisher", name: "Demo publisher" };
const visitor: Actor = { role: "visitor", name: "Visitor" };
const T = "2026-12-07T00:00:00.000Z";
const ID = "demo-framed-diamond";

const complete: AssetFields = {
  ...EMPTY_FIELDS,
  nameEn: "Framed diamond",
  purpose: "decorative",
  creator: "Demo designer",
  source: "Original drawing for the demonstration",
  reuseTerms: "Not decided (demonstration)",
  artwork: sampleArtwork(GEOMETRY_SAMPLES[0]!),
};

function target(state: WorkflowState, id = ID): Target {
  const asset = findAsset(state, id)!;
  return { assetId: id, revision: latestRevision(asset).number, expectedVersion: asset.version };
}

function expectCode(fn: () => unknown, code: WorkflowError["code"]): WorkflowError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(WorkflowError);
    expect((error as WorkflowError).code).toBe(code);
    return error as WorkflowError;
  }
  throw new Error(`expected ${code}`);
}

/** Draft → submitted. */
function submitted(): WorkflowState {
  let state = createDraft(
    EMPTY_STATE,
    designer,
    { id: ID, kind: "icon", fields: complete },
    T,
  ).state;
  state = submitRevision(state, designer, target(state), complete, T);
  return state;
}

/** Revision 1 approved and published. */
function published(): WorkflowState {
  let state = approveRevision(submitted(), reviewer, target(submitted()), "", T);
  state = publishRevision(state, publisher, target(state), T);
  return state;
}

describe("drafts", () => {
  it("saves an incomplete draft and keeps it private", () => {
    let state = createDraft(
      EMPTY_STATE,
      designer,
      { id: ID, kind: "icon", fields: { ...EMPTY_FIELDS, nameEn: "Half done" } },
      T,
    ).state;
    state = saveDraft(state, designer, target(state), { ...EMPTY_FIELDS, nameEn: "Still half" }, T);
    const asset = findAsset(state, ID)!;
    expect(latestRevision(asset)).toMatchObject({ number: 1, status: "draft" });
    expect(latestRevision(asset).fields.nameEn).toBe("Still half");
    expect(asset.version).toBe(2);
    expect(publicRevisions(state)).toEqual([]);
  });

  it("rejects bad or duplicate IDs and non-designers", () => {
    expectCode(
      () => createDraft(EMPTY_STATE, designer, { id: "Framed", kind: "icon", fields: complete }, T),
      "VALIDATION",
    );
    expectCode(
      () =>
        createDraft(
          EMPTY_STATE,
          designer,
          { id: "dev-doorway", kind: "icon", fields: complete },
          T,
        ),
      "VALIDATION",
    );
    const state = createDraft(
      EMPTY_STATE,
      designer,
      { id: ID, kind: "icon", fields: complete },
      T,
    ).state;
    expectCode(
      () => createDraft(state, designer, { id: ID, kind: "icon", fields: complete }, T),
      "VALIDATION",
    );
    expectCode(
      () => createDraft(EMPTY_STATE, reviewer, { id: ID, kind: "icon", fields: complete }, T),
      "FORBIDDEN",
    );
  });

  it("suggests a demo-prefixed kebab-case ID", () => {
    expect(suggestId("Framed  Diamond!")).toBe("demo-framed-diamond");
    expect(suggestId("")).toBe("demo-icon");
  });
});

describe("submission", () => {
  it("lists every missing required field and saves nothing", () => {
    const state = createDraft(
      EMPTY_STATE,
      designer,
      { id: ID, kind: "icon", fields: EMPTY_FIELDS },
      T,
    ).state;
    const edits = { ...EMPTY_FIELDS, nameEn: "Unsaved edit" };
    const error = expectCode(
      () => submitRevision(state, designer, target(state), edits, T),
      "VALIDATION",
    );
    expect(Object.keys(error.fieldErrors).sort()).toEqual(
      ["artwork", "creator", "purpose", "reuseTerms", "source"].sort(),
    );
    expect(findAsset(state, ID)!.revisions[0]!.fields.nameEn).toBe("");
  });

  it("reports invalid artwork with its location", () => {
    const outside = {
      ...complete,
      artwork: {
        ...complete.artwork!,
        drawing: {
          width: 24,
          height: 24,
          shapes: [{ type: "rect", x: 20, y: 0, width: 10, height: 2 }],
        },
      },
    } as AssetFields;
    expect(submissionErrors(outside, "icon").artwork).toMatch(/shapes\[0\]/);
    expect(submissionErrors(complete, "horizontal-border").artwork).toMatch(/converted as icon/);
    expect(submissionErrors(complete, "icon")).toEqual({});
  });

  it("makes the revision read-only and hands it to the reviewer", () => {
    const state = submitted();
    const asset = findAsset(state, ID)!;
    expect(latestRevision(asset).status).toBe("submitted");
    expect(nextActor("submitted")).toBe("reviewer");
    expect(reviewQueue(state).map((a) => a.id)).toEqual([ID]);
    expectCode(() => saveDraft(state, designer, target(state), complete, T), "INVALID_STATE");
    expect(publicRevisions(state)).toEqual([]);
  });
});

describe("review", () => {
  it("requires a written reason to request changes", () => {
    const state = submitted();
    const error = expectCode(
      () => requestChanges(state, reviewer, target(state), "  ", T),
      "VALIDATION",
    );
    expect(error.fieldErrors.reason).toBeDefined();
    expectCode(
      () => requestChanges(state, designer, target(state), "Please fix it", T),
      "FORBIDDEN",
    );
  });

  it("keeps revision 1 and its comment when the designer resubmits revision 2", () => {
    let state = submitted();
    const reason = "Shrink the diamond so it does not touch the frame at 16 px.";
    state = requestChanges(state, reviewer, target(state), reason, T);
    expect(nextActor(latestRevision(findAsset(state, ID)!).status)).toBe("designer");
    expect(latestChangeRequest(findAsset(state, ID)!)?.comment).toBe(reason);

    state = startRevision(state, designer, target(state), T);
    const corrected = { ...complete, artwork: sampleArtwork(GEOMETRY_SAMPLES[1]!) };
    state = submitRevision(state, designer, target(state), corrected, T);

    const asset = findAsset(state, ID)!;
    expect(asset.revisions.map((r) => [r.number, r.status])).toEqual([
      [1, "changes-requested"],
      [2, "submitted"],
    ]);
    expect(asset.revisions[0]!.fields.artwork).toEqual(complete.artwork);
    expect(asset.history.filter((e) => e.kind === "changes-requested")).toHaveLength(1);
    expect(asset.history.filter((e) => e.kind === "artwork-replaced")).toHaveLength(1);
  });

  it("approval sends the revision to the publisher and keeps it private", () => {
    const state = approveRevision(submitted(), reviewer, target(submitted()), "", T);
    expect(latestRevision(findAsset(state, ID)!).status).toBe("approved");
    expect(publishQueue(state).map((a) => a.id)).toEqual([ID]);
    expect(reviewQueue(state)).toEqual([]);
    expect(publicDemoEntries(state)).toEqual([]);
    expect(findPublicDemoEntry(state, ID)).toBeUndefined();
  });
});

describe("publication", () => {
  it("publishes exactly the approved revision, once", () => {
    const state = published();
    const asset = findAsset(state, ID)!;
    expect(asset.publishedRevision).toBe(1);
    expect(latestRevision(asset).status).toBe("published");
    expect(publishQueue(state)).toEqual([]);
    // A second click from the same (now stale) screen is refused.
    const staleTarget = { assetId: ID, revision: 1, expectedVersion: asset.version - 1 };
    expectCode(() => publishRevision(state, publisher, staleTarget, T), "STALE");
    // Even with a fresh screen, a published revision cannot be published again.
    expectCode(() => publishRevision(state, publisher, target(state), T), "INVALID_STATE");
    expect(publicDemoEntries(state)).toHaveLength(1);
  });

  it("only a publisher can publish, and only an approved revision", () => {
    const approved = approveRevision(submitted(), reviewer, target(submitted()), "", T);
    expectCode(() => publishRevision(approved, reviewer, target(approved), T), "FORBIDDEN");
    expectCode(() => publishRevision(approved, visitor, target(approved), T), "FORBIDDEN");
    expectCode(
      () => publishRevision(submitted(), publisher, target(submitted()), T),
      "INVALID_STATE",
    );
  });

  it("keeps showing the published revision while a later one is in progress", () => {
    let state = published();
    state = startRevision(state, designer, target(state), T);
    const changed = { ...complete, nameEn: "Framed diamond, revised" };
    state = saveDraft(state, designer, target(state), changed, T);
    state = submitRevision(state, designer, target(state), changed, T);
    state = approveRevision(state, reviewer, target(state), "", T);

    let entry = findPublicDemoEntry(state, ID)!;
    expect(entry.asset.revision).toBe("r1");
    expect(entry.nameEn).toBe("Framed diamond");

    state = publishRevision(state, publisher, target(state), T);
    entry = findPublicDemoEntry(state, ID)!;
    expect(entry.asset.revision).toBe("r2");
    expect(entry.nameEn).toBe("Framed diamond, revised");
    expect(findAsset(state, ID)!.revisions.map((r) => r.status)).toEqual([
      "superseded",
      "published",
    ]);
    expect(publicDemoEntries(state)).toHaveLength(1);
  });

  it("detects actions from a stale screen", () => {
    const state = submitted();
    const old = target(state);
    const moved = requestChanges(state, reviewer, old, "Please correct the frame.", T);
    expectCode(() => approveRevision(moved, reviewer, old, "", T), "STALE");
  });
});

describe("public entries", () => {
  it("are honest demonstration records with no package export", () => {
    const entry = findPublicDemoEntry(published(), ID)!;
    expect(entry).toMatchObject({
      isDemo: true,
      isDevelopmentFixture: false,
      importPath: null,
      exportName: null,
    });
    // A simulated approval never becomes a cultural review in the library.
    expect(entry.asset.review.status).toBe("not-reviewed");
    expect(entry.asset.provenance.kind).toBe("development-fixture");
    expect(entry.asset.label).toMatch(/demonstration content/);
    expect(renderIcon(entry.asset, { size: 24 }).svg).toContain('width="24"');
  });

  it("never collide with package fixture IDs", () => {
    for (const item of CATALOG) expect(item.id.startsWith("demo-")).toBe(false);
  });

  it("start empty from missing or unreadable storage", () => {
    expect(parseState(null)).toBe(EMPTY_STATE);
    expect(parseState("{")).toBe(EMPTY_STATE);
    expect(parseState('{"schemaVersion":99,"assets":[]}')).toBe(EMPTY_STATE);
  });

  it("join catalog search, category filter and counts only once published", () => {
    const search = { ...DEFAULT_FILTERS, query: "framed", category: "icon" as const };
    const approved = approveRevision(submitted(), reviewer, target(submitted()), "", T);
    for (const state of [submitted(), approved]) {
      const entries = catalogWith(publicDemoEntries(state));
      expect(entries).toBe(CATALOG);
      expect(filterCatalog(entries, search)).toEqual([]);
    }
    const entries = catalogWith(publicDemoEntries(published()));
    expect(entries).toHaveLength(CATALOG.length + 1);
    expect(filterCatalog(entries, search).map((e) => e.id)).toEqual([ID]);
    expect(filterCatalog(entries, { ...DEFAULT_FILTERS, query: "demo" }).map((e) => e.id)).toEqual([
      ID,
    ]);
    expect(reviewCounts(entries, { ...DEFAULT_FILTERS, category: "icon" }).all).toBe(4);
    // Approval in the workflow never counts as an approved (culturally reviewed) asset.
    expect(reviewCounts(entries, DEFAULT_FILTERS).approved).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Imported SVG artwork

const samples = join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "..",
  "..",
  "packages",
  "svg-import",
  "samples",
);
const file = (name: string) => new Uint8Array(readFileSync(join(samples, name)));

function imported(name: string, kind: "icon" | "horizontal-border", fields = EMPTY_FIELDS) {
  const bytes = file(name);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const result = importSvg(bytes, { kind });
  return applyImport(fields, result, { fileName: name, sha256, byteLength: bytes.byteLength }, T);
}

const metadata = {
  nameEn: "Gate test",
  purpose: "functional" as const,
  creator: "Test designer",
  source: "Original drawing",
  reuseTerms: "Not decided",
};

describe("imported artwork", () => {
  it("records the converted geometry with a source-file reference, never as a fixture", () => {
    const fields = { ...imported("icon-supported.svg", "icon"), ...metadata };
    expect(fields.color).toBe("#8b5e34");
    expect(fields.artwork?.origin).toMatchObject({
      type: "svg-import",
      source: {
        fileName: "icon-supported.svg",
        converter: "kbach-khmer-svg-import/1",
        viewBox: "0 0 24 24",
      },
    });
    expect(submissionErrors(fields, "icon")).toEqual({});
    expect(JSON.stringify(fields)).not.toMatch(/development-fixture|release-snapshot|approved/);
  });

  it("keeps metadata and the earlier artwork when a replacement file fails", () => {
    const before = {
      ...imported("icon-supported.svg", "icon"),
      ...metadata,
      culturalNotes: "Note",
    };
    const after = imported("unsupported-curve.svg", "icon", before);
    expect(after).toBe(before);
    const notSquare = imported("border-with-whitespace.svg", "icon", before);
    expect(notSquare).toBe(before);
  });

  it("keeps a border's whole repeat unit and requires a matching asset type", () => {
    const fields = { ...imported("border-with-whitespace.svg", "horizontal-border"), ...metadata };
    expect(fields.artwork?.drawing.width).toBe(48);
    expect(submissionErrors(fields, "horizontal-border")).toEqual({});
    expect(submissionErrors(fields, "icon").artwork).toBeDefined();
    const state = createDraft(
      EMPTY_STATE,
      designer,
      { id: "demo-border", kind: "icon", fields: EMPTY_FIELDS },
      T,
    ).state;
    expectCode(
      () => saveDraft(state, designer, target(state, "demo-border"), fields, T),
      "VALIDATION",
    );
  });

  it("lets the reviewer reopen the exact submitted revision after the designer starts another", () => {
    const id = "demo-gate";
    const first = { ...imported("icon-supported.svg", "icon"), ...metadata };
    let state = createDraft(EMPTY_STATE, designer, { id, kind: "icon", fields: first }, T).state;
    state = submitRevision(state, designer, target(state, id), first, T);
    state = requestChanges(
      state,
      reviewer,
      target(state, id),
      "Use straight edges on the base.",
      T,
    );
    state = startRevision(state, designer, target(state, id), T);
    const replacement = {
      ...first,
      artwork: imported("closed-path.svg", "icon").artwork,
    };
    state = saveDraft(state, designer, target(state, id), replacement, T);

    const asset = findAsset(state, id)!;
    expect(reviewableRevision(asset)?.number).toBe(1);
    expect(reviewableRevision(asset, 1)?.fields.artwork).toEqual(first.artwork);
    expect(reviewableRevision(asset, 2)?.status).toBe("draft");
    const replaced = asset.history.find((e) => e.kind === "artwork-replaced");
    expect(replaced?.revision).toBe(2);
    expect(replaced?.comment).toMatch(/icon-supported\.svg.*closed-path\.svg/);
  });

  it("binds approval to the artwork and never publishes imported artwork in the demo", () => {
    const id = "demo-gate";
    const fields = { ...imported("icon-supported.svg", "icon"), ...metadata };
    let state = createDraft(EMPTY_STATE, designer, { id, kind: "icon", fields }, T).state;
    state = submitRevision(state, designer, target(state, id), fields, T);
    state = approveRevision(state, reviewer, target(state, id), "", T);
    const asset = findAsset(state, id)!;
    expect(asset.history.at(-1)?.artworkKey).toBe(artworkKey(fields.artwork));
    expect(publishQueue(state)).toEqual([]);
    expect(releaseQueue(state).map((a) => a.id)).toEqual([id]);
    expectCode(() => publishRevision(state, publisher, target(state, id), T), "INVALID_STATE");
    expect(publicDemoEntries(state)).toEqual([]);
  });

  it("migrates records saved by the first demo version", () => {
    const v1 = {
      schemaVersion: 1,
      assets: [
        {
          id: ID,
          createdBy: designer,
          createdAt: T,
          version: 3,
          publishedRevision: null,
          revisions: [
            {
              number: 1,
              status: "approved",
              createdAt: T,
              updatedAt: T,
              fields: {
                ...metadata,
                nameKm: "",
                summary: "",
                color: "#112233",
                geometry: JSON.stringify(GEOMETRY_SAMPLES[0]!.shapes),
              },
            },
          ],
          history: [{ kind: "approved", revision: 1, at: T, by: reviewer }],
        },
      ],
    };
    const state = parseState(JSON.stringify(v1));
    const asset = findAsset(state, ID)!;
    expect(asset.kind).toBe("icon");
    expect(latestRevision(asset).fields.artwork?.drawing.shapes).toEqual(
      GEOMETRY_SAMPLES[0]!.shapes,
    );
    expect(publishQueue(state).map((a) => a.id)).toEqual([ID]);
    expect(() => publishRevision(state, publisher, target(state), T)).not.toThrow();
  });
});
