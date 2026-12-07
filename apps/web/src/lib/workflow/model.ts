/**
 * Asset submission, review and publication workflow — demonstration model.
 *
 * Every rule about who may do what, and when, lives in this file as pure
 * functions over a {@link WorkflowState}. The browser store (`store.ts`) only
 * loads state, calls one of these operations and saves the result, so the
 * future Spring Boot API can mirror these rules one to one.
 *
 * This is a LOCAL SIMULATION. Roles are chosen with a development switcher;
 * nothing here authenticates anyone. The real API must enforce permissions
 * and public visibility on the server.
 *
 * Artwork comes from one of two places:
 * - an SVG file converted by `kbach-khmer-svg-import` ("svg-import"). The
 *   revision keeps the converted geometry plus a reference to the original
 *   file (name, size, SHA-256) as source evidence. It is an unreviewed
 *   submission: it is never labelled a development fixture and never given
 *   approval or release metadata here.
 * - a synthetic demonstration sample ("demo-sample"), plain test shapes for
 *   trying the workflow. Only these can be "published" in the local demo,
 *   because the demo catalog can show them honestly as development content.
 *
 * Two different "reviews" exist and must not be confused:
 * - the workflow decision recorded here (changes requested / approved), and
 * - the library's `review.status`, which records cultural review of Khmer
 *   artwork. A simulated approval never changes it.
 */
import {
  ICON_SCHEMA_VERSION,
  KbachKhmerError,
  TECHNICAL_LIMITS,
  validateDrawing,
  validateIconAsset,
  type Drawing,
  type IconAsset,
  type IconPurpose,
} from "kbach-khmer";

export const WORKFLOW_SCHEMA_VERSION = 2;

/** Rendered sizes of a published demonstration icon. */
export const DEMO_SIZE = { default: 24, min: 16, max: 256 } as const;

/** Prefix of every demonstration asset ID, so it never collides with a package fixture. */
export const DEMO_ID_PREFIX = "demo-";

export type Role = "designer" | "reviewer" | "publisher" | "visitor";

export const ROLES: readonly { id: Role; label: string; description: string }[] = [
  { id: "designer", label: "Designer", description: "Imports artwork and submits revisions." },
  { id: "reviewer", label: "Reviewer", description: "Requests changes or approves revisions." },
  { id: "publisher", label: "Publisher", description: "Publishes approved revisions." },
  { id: "visitor", label: "Visitor", description: "Sees the public catalog only." },
];

export interface Actor {
  readonly role: Role;
  /** Display name recorded in the history, e.g. "Demo designer". */
  readonly name: string;
}

export type AssetKind = "icon" | "horizontal-border";

export const KIND_LABEL: Record<AssetKind, string> = {
  icon: "Icon",
  "horizontal-border": "Horizontal border",
};

/**
 * Status of one revision.
 * - draft: editable by the designer, private.
 * - submitted: read-only, waiting for a reviewer.
 * - changes-requested: read-only, the reviewer's reason is attached.
 * - approved: read-only, waiting for a publisher. Still private.
 * - published: the revision visitors see.
 * - superseded: was published, replaced by a later published revision.
 */
export type RevisionStatus =
  "draft" | "submitted" | "changes-requested" | "approved" | "published" | "superseded";

/** The original file a revision's geometry was converted from (source evidence). */
export interface SourceFile {
  readonly fileName: string;
  /** Lowercase hex SHA-256 of the file's exact bytes. */
  readonly sha256: string;
  readonly byteLength: number;
  readonly mediaType: "image/svg+xml";
  /** Converter and rule version, e.g. "kbach-khmer-svg-import/1". */
  readonly converter: string;
  /** The file's own viewBox, as found, e.g. "0 0 24 24". */
  readonly viewBox: string;
  readonly importedAt: string;
  /** Notes from the conversion (skipped invisible shapes, ignored editor data). */
  readonly notes: readonly string[];
}

export type ArtworkOrigin =
  | { readonly type: "svg-import"; readonly source: SourceFile }
  | { readonly type: "demo-sample"; readonly sampleId: string | null };

/** Converted, validated geometry plus where it came from. */
export interface Artwork {
  readonly kind: AssetKind;
  /** Drawing area (the SVG viewBox, moved to 0,0) and shapes in document order. */
  readonly drawing: Drawing;
  readonly origin: ArtworkOrigin;
}

/** Fields the designer edits. Strings may be empty while a draft is incomplete. */
export interface AssetFields {
  /** Working name in English. */
  readonly nameEn: string;
  /** Optional: a Khmer name is never invented; it is entered by a person. */
  readonly nameKm: string;
  /** Icons only. */
  readonly purpose: IconPurpose | "";
  readonly summary: string;
  /** Khmer terminology and cultural notes, kept for human review. Optional. */
  readonly culturalNotes: string;
  readonly creator: string;
  readonly source: string;
  readonly reuseTerms: string;
  /** Default color, `#rrggbb`. Set from the imported file. */
  readonly color: string;
  readonly artwork: Artwork | null;
}

export const EMPTY_FIELDS: AssetFields = {
  nameEn: "",
  nameKm: "",
  purpose: "",
  summary: "",
  culturalNotes: "",
  creator: "",
  source: "",
  reuseTerms: "",
  color: "#8b5e34",
  artwork: null,
};

export type HistoryEventKind =
  | "created"
  | "saved"
  | "artwork-replaced"
  | "submitted"
  | "changes-requested"
  | "approved"
  | "published"
  | "revision-started";

export interface HistoryEvent {
  readonly kind: HistoryEventKind;
  readonly revision: number;
  readonly at: string;
  readonly by: Actor;
  /** Reviewer's reason when changes were requested; optional note otherwise. */
  readonly comment?: string;
  /**
   * Fingerprint of the artwork the event applies to (see {@link artworkKey}).
   * An approval covers exactly this artwork; publication checks it.
   */
  readonly artworkKey?: string;
}

export interface Revision {
  readonly number: number;
  readonly status: RevisionStatus;
  readonly fields: AssetFields;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly submittedAt?: string;
  readonly decidedAt?: string;
  readonly publishedAt?: string;
}

export interface WorkflowAsset {
  /** Stable asset ID, also the public URL segment once published. */
  readonly id: string;
  /** Chosen with the first draft; fixed afterwards. */
  readonly kind: AssetKind;
  readonly createdBy: Actor;
  readonly createdAt: string;
  /** Increases on every change; used to detect actions from a stale screen. */
  readonly version: number;
  /** Oldest first. The last one is the working revision. */
  readonly revisions: readonly Revision[];
  /** Revision number visitors see, or `null` while nothing is published. */
  readonly publishedRevision: number | null;
  readonly history: readonly HistoryEvent[];
}

export interface WorkflowState {
  readonly schemaVersion: typeof WORKFLOW_SCHEMA_VERSION;
  readonly assets: readonly WorkflowAsset[];
}

export const EMPTY_STATE: WorkflowState = { schemaVersion: WORKFLOW_SCHEMA_VERSION, assets: [] };

// ---------------------------------------------------------------------------
// Errors

export type WorkflowErrorCode =
  /** The record changed since the screen loaded it. Offer a refresh. */
  | "STALE"
  /** The action does not apply to the revision's current status. */
  | "INVALID_STATE"
  /** The current role may not perform the action. */
  | "FORBIDDEN"
  | "NOT_FOUND"
  /** Required fields are missing or invalid; see `fieldErrors`. */
  | "VALIDATION";

export type FieldErrors = Partial<Record<keyof AssetFields | "id" | "reason", string>>;

export class WorkflowError extends Error {
  readonly code: WorkflowErrorCode;
  readonly fieldErrors: FieldErrors;

  constructor(code: WorkflowErrorCode, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "WorkflowError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

// ---------------------------------------------------------------------------
// Artwork checks

const MAX_TEXT = 500;
const MAX_NOTES = 2000;

/** Lowercase kebab-case ID from an English name, with the demo prefix. */
export function suggestId(nameEn: string, kind: AssetKind = "icon"): string {
  const slug = nameEn
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `${DEMO_ID_PREFIX}${slug || (kind === "icon" ? "icon" : "border")}`;
}

/**
 * Identifies an artwork's exact content: the source file checksum for an
 * import, or the geometry itself for a demonstration sample. Two revisions
 * with the same key show the same drawing.
 */
export function artworkKey(artwork: Artwork | null): string {
  if (!artwork) return "none";
  if (artwork.origin.type === "svg-import") return `sha256:${artwork.origin.source.sha256}`;
  return `geometry:${JSON.stringify(artwork.drawing)}`;
}

/** Why this artwork cannot be submitted as this kind of asset, or `null`. */
export function artworkProblem(artwork: Artwork | null, kind: AssetKind): string | null {
  if (!artwork) return "Import an SVG file (or use a demonstration sample).";
  if (artwork.kind !== kind) {
    return `This artwork was converted as ${KIND_LABEL[artwork.kind].toLowerCase()}, but the asset is ${kind === "icon" ? "an icon" : "a horizontal border"}. Import the file again as ${KIND_LABEL[kind].toLowerCase()}.`;
  }
  try {
    validateDrawing(artwork.drawing);
  } catch (error) {
    if (error instanceof KbachKhmerError) return `The artwork is not valid: ${error.message}.`;
    throw error;
  }
  if (kind === "icon" && artwork.drawing.width !== artwork.drawing.height) {
    return "An icon needs a square drawing area.";
  }
  if (kind === "icon" && artwork.drawing.width > TECHNICAL_LIMITS.maxIconGrid) {
    return `An icon's drawing area may be at most ${TECHNICAL_LIMITS.maxIconGrid} units.`;
  }
  if (
    artwork.origin.type === "svg-import" &&
    !/^[0-9a-f]{64}$/.test(artwork.origin.source.sha256)
  ) {
    return "The source file reference is incomplete. Import the file again.";
  }
  return null;
}

/** Problems that block submission, keyed by field. Empty when ready. */
export function submissionErrors(fields: AssetFields, kind: AssetKind): FieldErrors {
  const errors: { -readonly [K in keyof FieldErrors]: string } = {};
  const required: [keyof AssetFields, string][] = [
    ["nameEn", "Enter a working name in English."],
    ["creator", "Enter who drew the artwork."],
    ["source", "Describe the source drawing, or state that it is original."],
    ["reuseTerms", "State the reuse terms, or that they are not yet decided."],
  ];
  for (const [key, message] of required) {
    const value = fields[key];
    if (typeof value === "string" && value.trim() === "") errors[key] = message;
  }
  for (const key of ["nameEn", "nameKm", "summary", "creator", "source", "reuseTerms"] as const) {
    if (fields[key].length > MAX_TEXT) errors[key] = `Use at most ${MAX_TEXT} characters.`;
  }
  if (fields.culturalNotes.length > MAX_NOTES) {
    errors.culturalNotes = `Use at most ${MAX_NOTES} characters.`;
  }
  if (kind === "icon" && fields.purpose === "") errors.purpose = "Choose functional or decorative.";
  if (!/^#[0-9a-fA-F]{6}$/.test(fields.color)) errors.color = "Use a #RRGGBB color.";
  const problem = artworkProblem(fields.artwork, kind);
  if (problem) errors.artwork = problem;
  return errors;
}

/** True when the local demo may publish this revision to the demo catalog. */
export function demoPublishable(asset: WorkflowAsset, revision: Revision): boolean {
  return asset.kind === "icon" && revision.fields.artwork?.origin.type === "demo-sample";
}

/**
 * The library icon of a demonstration-sample revision, for the demo catalog.
 * Synthetic test shapes only, so the library provenance is honestly a
 * development fixture and its review status stays "not-reviewed". Imported
 * artwork never passes through here.
 */
export function revisionAsset(asset: WorkflowAsset, revision: Revision): IconAsset {
  const { fields } = revision;
  if (!demoPublishable(asset, revision) || !fields.artwork) {
    throw new WorkflowError(
      "INVALID_STATE",
      "Only demonstration-sample icons can be shown in the local demo catalog.",
    );
  }
  return validateIconAsset({
    schemaVersion: ICON_SCHEMA_VERSION,
    kind: "icon",
    id: asset.id,
    revision: `r${revision.number}`,
    label: `${fields.nameEn.trim()} (demonstration content)`,
    grid: fields.artwork.drawing.width,
    shapes: fields.artwork.drawing.shapes,
    purpose: fields.purpose || "decorative",
    color: { default: fields.color.toLowerCase() },
    size: { ...DEMO_SIZE },
    provenance: {
      kind: "development-fixture",
      author: fields.creator.trim() || "Not recorded",
      note: "Demonstration content created in the local workflow simulation. Not reviewed Khmer artwork; no cultural name, meaning or reuse permission is established by this record.",
    },
    review: { status: "not-reviewed" },
  });
}

// ---------------------------------------------------------------------------
// Queries

export function findAsset(state: WorkflowState, id: string): WorkflowAsset | undefined {
  return state.assets.find((asset) => asset.id === id);
}

export function latestRevision(asset: WorkflowAsset): Revision {
  const last = asset.revisions.at(-1);
  if (!last) throw new WorkflowError("NOT_FOUND", `Asset ${asset.id} has no revisions.`);
  return last;
}

export function getRevision(asset: WorkflowAsset, number: number): Revision | undefined {
  return asset.revisions.find((revision) => revision.number === number);
}

/** The most recent reviewer comment asking for changes, if the latest round had one. */
export function latestChangeRequest(asset: WorkflowAsset): HistoryEvent | undefined {
  return [...asset.history].reverse().find((event) => event.kind === "changes-requested");
}

/** Who acts next on the working revision, for "what happens next" messages. */
export function nextActor(status: RevisionStatus): Role | null {
  switch (status) {
    case "draft":
    case "changes-requested":
      return "designer";
    case "submitted":
      return "reviewer";
    case "approved":
      return "publisher";
    default:
      return null;
  }
}

export function reviewQueue(state: WorkflowState): WorkflowAsset[] {
  return state.assets.filter((asset) => latestRevision(asset).status === "submitted");
}

/** Approved revisions the local demo can publish (demonstration-sample icons). */
export function publishQueue(state: WorkflowState): WorkflowAsset[] {
  return state.assets.filter((asset) => {
    const revision = latestRevision(asset);
    return revision.status === "approved" && demoPublishable(asset, revision);
  });
}

/**
 * Approved revisions with imported artwork. Publishing them needs the
 * release step of the future API (a reviewed release snapshot), which this
 * demo does not simulate.
 */
export function releaseQueue(state: WorkflowState): WorkflowAsset[] {
  return state.assets.filter((asset) => {
    const revision = latestRevision(asset);
    return revision.status === "approved" && !demoPublishable(asset, revision);
  });
}

/** The approval event of a revision, if it was approved. */
export function approvalOf(asset: WorkflowAsset, number: number): HistoryEvent | undefined {
  return [...asset.history]
    .reverse()
    .find((event) => event.kind === "approved" && event.revision === number);
}

/**
 * The revision a reviewer should see: the given number, or else the latest
 * revision that is not a private draft.
 */
export function reviewableRevision(asset: WorkflowAsset, number?: number): Revision | undefined {
  if (number !== undefined) return getRevision(asset, number);
  return [...asset.revisions].reverse().find((revision) => revision.status !== "draft");
}

export function designerAssets(state: WorkflowState, designer: Actor): WorkflowAsset[] {
  return state.assets.filter((asset) => asset.createdBy.name === designer.name);
}

/**
 * Public view: for each asset with a published revision, that revision only.
 * Drafts, submitted, changes-requested and approved-but-unpublished revisions
 * are never returned, including later revisions of a published asset.
 */
export function publicRevisions(
  state: WorkflowState,
): { asset: WorkflowAsset; revision: Revision }[] {
  const result: { asset: WorkflowAsset; revision: Revision }[] = [];
  for (const asset of state.assets) {
    if (asset.publishedRevision === null) continue;
    const revision = getRevision(asset, asset.publishedRevision);
    if (revision?.status === "published") result.push({ asset, revision });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Transitions

/** Identifies the exact record a screen acted on. */
export interface Target {
  readonly assetId: string;
  /** Revision number shown on the screen. */
  readonly revision: number;
  /** `WorkflowAsset.version` shown on the screen. */
  readonly expectedVersion: number;
}

function requireRole(actor: Actor, ...roles: Role[]): void {
  if (!roles.includes(actor.role)) {
    const allowed = roles.map((r) => ROLES.find((x) => x.id === r)?.label ?? r).join(" or ");
    throw new WorkflowError("FORBIDDEN", `Only a ${allowed} can do this.`);
  }
}

/** Finds the target and checks that it has not changed since the screen loaded. */
function locate(
  state: WorkflowState,
  target: Target,
): { asset: WorkflowAsset; revision: Revision } {
  const asset = findAsset(state, target.assetId);
  if (!asset) throw new WorkflowError("NOT_FOUND", `No submission with ID ${target.assetId}.`);
  const revision = latestRevision(asset);
  if (asset.version !== target.expectedVersion || revision.number !== target.revision) {
    throw new WorkflowError(
      "STALE",
      `This submission changed since you opened it (now revision ${revision.number}, ${STATUS_LABEL[revision.status].toLowerCase()}). Refresh to see the current version.`,
    );
  }
  return { asset, revision };
}

function requireStatus(revision: Revision, action: string, ...allowed: RevisionStatus[]): void {
  if (!allowed.includes(revision.status)) {
    throw new WorkflowError(
      "INVALID_STATE",
      `Cannot ${action}: revision ${revision.number} is ${STATUS_LABEL[revision.status].toLowerCase()}.`,
    );
  }
}

function replaceAsset(state: WorkflowState, next: WorkflowAsset): WorkflowState {
  return { ...state, assets: state.assets.map((a) => (a.id === next.id ? next : a)) };
}

function withLatest(
  asset: WorkflowAsset,
  revision: Revision,
  event: HistoryEvent,
  extra: Partial<WorkflowAsset> = {},
): WorkflowAsset {
  return {
    ...asset,
    ...extra,
    version: asset.version + 1,
    revisions: [...asset.revisions.slice(0, -1), revision],
    history: [...asset.history, event],
  };
}

function cleanFields(fields: AssetFields, kind: AssetKind): AssetFields {
  if (fields.artwork && fields.artwork.kind !== kind) {
    throw new WorkflowError("VALIDATION", "The artwork does not match the asset type.", {
      artwork: artworkProblem(fields.artwork, kind) ?? "Import the file again.",
    });
  }
  return {
    nameEn: fields.nameEn.trim(),
    nameKm: fields.nameKm.normalize("NFC").trim(),
    purpose: kind === "icon" ? fields.purpose : "",
    summary: fields.summary.trim(),
    culturalNotes: fields.culturalNotes.normalize("NFC").trim(),
    creator: fields.creator.trim(),
    source: fields.source.trim(),
    reuseTerms: fields.reuseTerms.trim(),
    color: fields.color.trim().toLowerCase(),
    artwork: fields.artwork,
  };
}

/** A history entry when the draft's artwork changes to a different drawing. */
function replacementEvent(
  before: AssetFields,
  after: AssetFields,
  revision: number,
  actor: Actor,
  now: string,
): HistoryEvent[] {
  if (before.artwork === null || artworkKey(before.artwork) === artworkKey(after.artwork))
    return [];
  const describe = (artwork: Artwork | null) =>
    !artwork
      ? "no artwork"
      : artwork.origin.type === "svg-import"
        ? `${artwork.origin.source.fileName} (SHA-256 ${artwork.origin.source.sha256.slice(0, 12)}…)`
        : "a demonstration sample";
  return [
    {
      kind: "artwork-replaced",
      revision,
      at: now,
      by: actor,
      comment: `Replaced ${describe(before.artwork)} with ${describe(after.artwork)}.`,
      artworkKey: artworkKey(after.artwork),
    },
  ];
}

/** Designer: start a new asset as revision 1 (draft). Incomplete fields are fine. */
export function createDraft(
  state: WorkflowState,
  actor: Actor,
  input: { id: string; kind: AssetKind; fields: AssetFields },
  now: string,
): { state: WorkflowState; asset: WorkflowAsset } {
  requireRole(actor, "designer");
  const id = input.id.trim();
  if (
    !/^demo-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
    id.length > TECHNICAL_LIMITS.maxIdentifierLength
  ) {
    throw new WorkflowError("VALIDATION", "Check the asset ID.", {
      id: `Use lowercase letters, digits and hyphens, starting with "${DEMO_ID_PREFIX}".`,
    });
  }
  if (findAsset(state, id)) {
    throw new WorkflowError("VALIDATION", "That asset ID is taken.", {
      id: "This ID is already used. Choose another.",
    });
  }
  if (input.kind !== "icon" && input.kind !== "horizontal-border") {
    throw new WorkflowError("VALIDATION", "Choose the asset type.");
  }
  const asset: WorkflowAsset = {
    id,
    kind: input.kind,
    createdBy: actor,
    createdAt: now,
    version: 1,
    revisions: [
      {
        number: 1,
        status: "draft",
        fields: cleanFields(input.fields, input.kind),
        createdAt: now,
        updatedAt: now,
      },
    ],
    publishedRevision: null,
    history: [{ kind: "created", revision: 1, at: now, by: actor }],
  };
  return { state: { ...state, assets: [...state.assets, asset] }, asset };
}

/** Designer: save the working draft. Incomplete fields are allowed. */
export function saveDraft(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  fields: AssetFields,
  now: string,
): WorkflowState {
  requireRole(actor, "designer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "save", "draft");
  const clean = cleanFields(fields, asset.kind);
  const next = withLatest(
    asset,
    { ...revision, fields: clean, updatedAt: now },
    { kind: "saved", revision: revision.number, at: now, by: actor },
  );
  return replaceAsset(state, {
    ...next,
    history: [
      ...asset.history,
      ...replacementEvent(revision.fields, clean, revision.number, actor, now),
      { kind: "saved", revision: revision.number, at: now, by: actor },
    ],
  });
}

/** Designer: submit the working draft for review. It becomes read-only. */
export function submitRevision(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  fields: AssetFields,
  now: string,
): WorkflowState {
  requireRole(actor, "designer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "submit", "draft");
  const clean = cleanFields(fields, asset.kind);
  const errors = submissionErrors(clean, asset.kind);
  if (Object.keys(errors).length > 0) {
    // Nothing is saved, so the caller keeps the user's unsaved edits on screen.
    throw new WorkflowError("VALIDATION", "Some required information is missing.", errors);
  }
  const submitted: HistoryEvent = {
    kind: "submitted",
    revision: revision.number,
    at: now,
    by: actor,
    artworkKey: artworkKey(clean.artwork),
  };
  const next = withLatest(
    asset,
    { ...revision, fields: clean, status: "submitted", updatedAt: now, submittedAt: now },
    submitted,
  );
  return replaceAsset(state, {
    ...next,
    history: [
      ...asset.history,
      ...replacementEvent(revision.fields, clean, revision.number, actor, now),
      submitted,
    ],
  });
}

/** Reviewer: send the submitted revision back with a required written reason. */
export function requestChanges(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  reason: string,
  now: string,
): WorkflowState {
  requireRole(actor, "reviewer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "request changes", "submitted");
  const comment = reason.trim();
  if (comment.length < 10) {
    throw new WorkflowError("VALIDATION", "Explain what needs to change.", {
      reason: "Write at least 10 characters so the designer knows what to correct.",
    });
  }
  return replaceAsset(
    state,
    withLatest(
      asset,
      { ...revision, status: "changes-requested", updatedAt: now, decidedAt: now },
      { kind: "changes-requested", revision: revision.number, at: now, by: actor, comment },
    ),
  );
}

/** Reviewer: approve the submitted revision. It stays private until published. */
export function approveRevision(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  note: string,
  now: string,
): WorkflowState {
  requireRole(actor, "reviewer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "approve", "submitted");
  const comment = note.trim();
  return replaceAsset(
    state,
    withLatest(
      asset,
      { ...revision, status: "approved", updatedAt: now, decidedAt: now },
      {
        kind: "approved",
        revision: revision.number,
        at: now,
        by: actor,
        ...(comment ? { comment } : {}),
        // The approval covers exactly this artwork.
        artworkKey: artworkKey(revision.fields.artwork),
      },
    ),
  );
}

/**
 * Designer: start the next revision from the latest one, copying its fields.
 * Allowed after changes were requested, or after publication (the published
 * revision stays public until the new one is itself published).
 */
export function startRevision(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  now: string,
): WorkflowState {
  requireRole(actor, "designer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "start a new revision", "changes-requested", "published");
  const number = revision.number + 1;
  return replaceAsset(state, {
    ...asset,
    version: asset.version + 1,
    revisions: [
      ...asset.revisions,
      { number, status: "draft", fields: revision.fields, createdAt: now, updatedAt: now },
    ],
    history: [...asset.history, { kind: "revision-started", revision: number, at: now, by: actor }],
  });
}

/**
 * Publisher: publish exactly the approved revision. The previously published
 * revision, if any, becomes "superseded". Repeating the action for a
 * revision that is already published fails with INVALID_STATE (or STALE when
 * the screen is out of date), so no duplicate entry can be created.
 */
export function publishRevision(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  now: string,
): WorkflowState {
  requireRole(actor, "publisher");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "publish", "approved");
  if (!demoPublishable(asset, revision)) {
    throw new WorkflowError(
      "INVALID_STATE",
      "Imported artwork is published through the release step of the API, which this local demo does not simulate.",
    );
  }
  // The approval must cover exactly the artwork being published.
  if (approvalOf(asset, revision.number)?.artworkKey !== artworkKey(revision.fields.artwork)) {
    throw new WorkflowError(
      "INVALID_STATE",
      `Revision ${revision.number}'s artwork differs from what was approved. It needs a new review.`,
    );
  }
  // Re-validate against the library contract at the moment of publication.
  revisionAsset(asset, revision);
  const revisions = asset.revisions.map((r) =>
    r.number === revision.number
      ? { ...r, status: "published" as const, updatedAt: now, publishedAt: now }
      : r.status === "published"
        ? { ...r, status: "superseded" as const, updatedAt: now }
        : r,
  );
  return replaceAsset(state, {
    ...asset,
    version: asset.version + 1,
    revisions,
    publishedRevision: revision.number,
    history: [
      ...asset.history,
      { kind: "published", revision: revision.number, at: now, by: actor },
    ],
  });
}

// ---------------------------------------------------------------------------
// Labels shared by the screens

export const STATUS_LABEL: Record<RevisionStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  "changes-requested": "Changes requested",
  approved: "Approved, not published",
  published: "Published",
  superseded: "Superseded",
};

export const EVENT_LABEL: Record<HistoryEventKind, string> = {
  created: "Draft created",
  saved: "Draft saved",
  "artwork-replaced": "Artwork replaced",
  submitted: "Submitted for review",
  "changes-requested": "Changes requested",
  approved: "Revision approved",
  published: "Published to catalog",
  "revision-started": "New revision started",
};

/**
 * Records saved by the first demo version (schema 1) kept icon geometry as
 * JSON text on a 24-unit grid. They become demonstration-sample artwork.
 */
function migrateV1(value: { assets: unknown[] }): WorkflowState {
  const assets = value.assets.map((raw) => {
    const asset = raw as WorkflowAsset & {
      revisions: (Revision & { fields: Record<string, unknown> })[];
    };
    const revisions = asset.revisions.map((revision) => {
      const { geometry, ...rest } = revision.fields as { geometry?: unknown };
      let artwork: Artwork | null;
      try {
        const shapes = JSON.parse(String(geometry)) as Drawing["shapes"];
        const drawing = validateDrawing({ width: 24, height: 24, shapes });
        artwork = { kind: "icon", drawing, origin: { type: "demo-sample", sampleId: null } };
      } catch {
        artwork = null;
      }
      return {
        ...revision,
        fields: { ...EMPTY_FIELDS, ...(rest as Partial<AssetFields>), artwork },
      };
    });
    const history = asset.history.map((event) =>
      event.kind === "approved" || event.kind === "submitted"
        ? {
            ...event,
            artworkKey: artworkKey(
              getRevision({ ...asset, revisions }, event.revision)?.fields.artwork ?? null,
            ),
          }
        : event,
    );
    return { ...asset, kind: "icon" as const, revisions, history };
  });
  return { schemaVersion: WORKFLOW_SCHEMA_VERSION, assets };
}

/** Read stored state defensively; unknown shapes start empty rather than crash. */
export function parseState(raw: string | null): WorkflowState {
  if (!raw) return EMPTY_STATE;
  try {
    const value = JSON.parse(raw) as { schemaVersion?: unknown; assets?: unknown };
    if (!Array.isArray(value.assets)) return EMPTY_STATE;
    if (value.schemaVersion === 1) return migrateV1({ assets: value.assets });
    if (value.schemaVersion !== WORKFLOW_SCHEMA_VERSION) return EMPTY_STATE;
    return value as WorkflowState;
  } catch {
    return EMPTY_STATE;
  }
}
