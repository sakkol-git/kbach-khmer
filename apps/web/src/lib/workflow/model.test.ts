import { renderIcon } from "kbach-khmer";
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
  type IconFields,
  type Target,
  type WorkflowState,
} from "./model";
import { findPublicDemoEntry, publicDemoEntries } from "./public";
import { GEOMETRY_SAMPLES, geometryText } from "./samples";

const designer: Actor = { role: "designer", name: "Demo designer" };
const reviewer: Actor = { role: "reviewer", name: "Demo reviewer" };
const publisher: Actor = { role: "publisher", name: "Demo publisher" };
const visitor: Actor = { role: "visitor", name: "Visitor" };
const T = "2026-12-07T00:00:00.000Z";
const ID = "demo-framed-diamond";

const complete: IconFields = {
  ...EMPTY_FIELDS,
  nameEn: "Framed diamond",
  purpose: "decorative",
  creator: "Demo designer",
  source: "Original drawing for the demonstration",
  reuseTerms: "Not decided (demonstration)",
  geometry: geometryText(GEOMETRY_SAMPLES[0]!.shapes),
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
  let state = createDraft(EMPTY_STATE, designer, { id: ID, fields: complete }, T).state;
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
      { id: ID, fields: { ...EMPTY_FIELDS, nameEn: "Half done" } },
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
      () => createDraft(EMPTY_STATE, designer, { id: "Framed", fields: complete }, T),
      "VALIDATION",
    );
    expectCode(
      () => createDraft(EMPTY_STATE, designer, { id: "dev-doorway", fields: complete }, T),
      "VALIDATION",
    );
    const state = createDraft(EMPTY_STATE, designer, { id: ID, fields: complete }, T).state;
    expectCode(() => createDraft(state, designer, { id: ID, fields: complete }, T), "VALIDATION");
    expectCode(
      () => createDraft(EMPTY_STATE, reviewer, { id: ID, fields: complete }, T),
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
    const state = createDraft(EMPTY_STATE, designer, { id: ID, fields: EMPTY_FIELDS }, T).state;
    const edits = { ...EMPTY_FIELDS, nameEn: "Unsaved edit" };
    const error = expectCode(
      () => submitRevision(state, designer, target(state), edits, T),
      "VALIDATION",
    );
    expect(Object.keys(error.fieldErrors).sort()).toEqual(
      ["creator", "geometry", "purpose", "reuseTerms", "source"].sort(),
    );
    expect(findAsset(state, ID)!.revisions[0]!.fields.nameEn).toBe("");
  });

  it("reports invalid geometry with its location", () => {
    expect(submissionErrors({ ...complete, geometry: "[" }).geometry).toMatch(/not valid JSON/);
    expect(
      submissionErrors({
        ...complete,
        geometry: '[{"type":"rect","x":20,"y":0,"width":10,"height":2}]',
      }).geometry,
    ).toMatch(/shapes\[0\]/);
    expect(submissionErrors(complete)).toEqual({});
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
    const corrected = { ...complete, geometry: geometryText(GEOMETRY_SAMPLES[1]!.shapes) };
    state = submitRevision(state, designer, target(state), corrected, T);

    const asset = findAsset(state, ID)!;
    expect(asset.revisions.map((r) => [r.number, r.status])).toEqual([
      [1, "changes-requested"],
      [2, "submitted"],
    ]);
    expect(asset.revisions[0]!.fields.geometry).toBe(complete.geometry);
    expect(asset.history.filter((e) => e.kind === "changes-requested")).toHaveLength(1);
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
