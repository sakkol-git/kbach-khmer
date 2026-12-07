/**
 * Icon submission, review and publication workflow — demonstration model.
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
 * Two different "reviews" exist and must not be confused:
 * - the workflow decision recorded here (changes requested / approved), and
 * - the library's `review.status`, which records cultural review of Khmer
 *   artwork. Demonstration icons are synthetic, so their library provenance
 *   stays "development-fixture" and their `review.status` stays
 *   "not-reviewed" even after a simulated approval.
 */
import {
  ICON_SCHEMA_VERSION,
  KbachKhmerError,
  TECHNICAL_LIMITS,
  validateIconAsset,
  type IconAsset,
  type IconPurpose,
  type IconShape,
} from "kbach-khmer";

export const WORKFLOW_SCHEMA_VERSION = 1;

/** Square drawing grid used for every demonstration icon. */
export const DEMO_GRID = 24;
export const DEMO_SIZE = { default: 24, min: 16, max: 256 } as const;

/** Prefix of every demonstration asset ID, so it never collides with a package fixture. */
export const DEMO_ID_PREFIX = "demo-";

export type Role = "designer" | "reviewer" | "publisher" | "visitor";

export const ROLES: readonly { id: Role; label: string; description: string }[] = [
  { id: "designer", label: "Designer", description: "Creates drafts and submits revisions." },
  { id: "reviewer", label: "Reviewer", description: "Requests changes or approves revisions." },
  { id: "publisher", label: "Publisher", description: "Publishes approved revisions." },
  { id: "visitor", label: "Visitor", description: "Sees the public catalog only." },
];

export interface Actor {
  readonly role: Role;
  /** Display name recorded in the history, e.g. "Demo designer". */
  readonly name: string;
}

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

/** Fields the designer edits. Strings may be empty while a draft is incomplete. */
export interface IconFields {
  readonly nameEn: string;
  /** Optional: a Khmer name is never invented; it is entered by a person. */
  readonly nameKm: string;
  readonly purpose: IconPurpose | "";
  readonly summary: string;
  readonly creator: string;
  readonly source: string;
  readonly reuseTerms: string;
  /** Default color, `#rrggbb`. */
  readonly color: string;
  /** JSON array of icon shapes on the 24-unit grid. */
  readonly geometry: string;
}

export const EMPTY_FIELDS: IconFields = {
  nameEn: "",
  nameKm: "",
  purpose: "",
  summary: "",
  creator: "",
  source: "",
  reuseTerms: "",
  color: "#8b5e34",
  geometry: "",
};

export type HistoryEventKind =
  | "created"
  | "saved"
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
}

export interface Revision {
  readonly number: number;
  readonly status: RevisionStatus;
  readonly fields: IconFields;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly submittedAt?: string;
  readonly decidedAt?: string;
  readonly publishedAt?: string;
}

export interface WorkflowAsset {
  /** Stable asset ID, also the public URL segment once published. */
  readonly id: string;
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

export type FieldErrors = Partial<Record<keyof IconFields | "id" | "reason", string>>;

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
// Validation and conversion to the library's icon contract

const MAX_TEXT = 500;

/** Lowercase kebab-case ID from an English name, with the demo prefix. */
export function suggestId(nameEn: string): string {
  const slug = nameEn
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `${DEMO_ID_PREFIX}${slug || "icon"}`;
}

/** Parse the geometry text. Returns shapes, or an error sentence. */
export function parseGeometry(text: string): { shapes: IconShape[] } | { error: string } {
  if (text.trim() === "") return { error: "Add the icon geometry, or insert a sample." };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { error: "Geometry is not valid JSON. Check brackets and commas." };
  }
  if (!Array.isArray(value)) return { error: "Geometry must be a JSON array of shapes." };
  return { shapes: value as IconShape[] };
}

function assetFrom(id: string, revision: number, fields: IconFields, shapes: IconShape[]) {
  return {
    schemaVersion: ICON_SCHEMA_VERSION,
    kind: "icon",
    id,
    revision: `r${revision}`,
    label: `${fields.nameEn.trim()} (demonstration content)`,
    grid: DEMO_GRID,
    shapes,
    purpose: fields.purpose,
    color: { default: fields.color.toLowerCase() },
    size: { ...DEMO_SIZE },
    // Synthetic content: never a release snapshot, never "approved" in the
    // library's sense. The library itself rejects any other combination.
    provenance: {
      kind: "development-fixture",
      author: fields.creator.trim() || "Not recorded",
      note: "Demonstration content created in the local workflow simulation. Not reviewed Khmer artwork; no cultural name, meaning or reuse permission is established by this record.",
    },
    review: { status: "not-reviewed" },
  };
}

/**
 * The library icon for these fields, or `null` with a reason when the
 * geometry is not yet drawable. Used for previews of incomplete drafts.
 */
export function previewAsset(
  id: string,
  revision: number,
  fields: IconFields,
): { asset: IconAsset } | { error: string } {
  const parsed = parseGeometry(fields.geometry);
  if ("error" in parsed) return parsed;
  try {
    const candidate = assetFrom(
      id,
      revision,
      { ...fields, nameEn: fields.nameEn || "Untitled", purpose: fields.purpose || "decorative" },
      parsed.shapes,
    );
    return { asset: validateIconAsset(candidate) };
  } catch (error) {
    if (error instanceof KbachKhmerError) {
      return {
        error: `Geometry problem at ${error.path.replace(/^asset\./, "")}: ${error.message.replace(/^[^:]+: /, "")}.`,
      };
    }
    throw error;
  }
}

/** Problems that block submission, keyed by field. Empty when ready. */
export function submissionErrors(fields: IconFields): FieldErrors {
  const errors: { -readonly [K in keyof FieldErrors]: string } = {};
  const required: [keyof IconFields, string][] = [
    ["nameEn", "Enter an English name."],
    ["creator", "Enter who drew the icon."],
    ["source", "Describe the source drawing, or state that it is original."],
    ["reuseTerms", "State the reuse terms, or that they are not yet decided."],
  ];
  for (const [key, message] of required) {
    if (fields[key].trim() === "") errors[key] = message;
  }
  for (const key of Object.keys(fields) as (keyof IconFields)[]) {
    if (key !== "geometry" && fields[key].length > MAX_TEXT) {
      errors[key] = `Use at most ${MAX_TEXT} characters.`;
    }
  }
  if (fields.purpose === "") errors.purpose = "Choose functional or decorative.";
  if (!/^#[0-9a-fA-F]{6}$/.test(fields.color)) errors.color = "Use a #RRGGBB color.";
  const preview = previewAsset("demo-check", 1, fields);
  if ("error" in preview) errors.geometry = preview.error;
  return errors;
}

/** The library asset of a revision. Only call for complete revisions. */
export function revisionAsset(asset: WorkflowAsset, revision: Revision): IconAsset {
  const parsed = parseGeometry(revision.fields.geometry);
  if ("error" in parsed) throw new WorkflowError("VALIDATION", parsed.error);
  return validateIconAsset(assetFrom(asset.id, revision.number, revision.fields, parsed.shapes));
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

export function publishQueue(state: WorkflowState): WorkflowAsset[] {
  return state.assets.filter((asset) => latestRevision(asset).status === "approved");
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

function cleanFields(fields: IconFields): IconFields {
  return {
    nameEn: fields.nameEn.trim(),
    nameKm: fields.nameKm.normalize("NFC").trim(),
    purpose: fields.purpose,
    summary: fields.summary.trim(),
    creator: fields.creator.trim(),
    source: fields.source.trim(),
    reuseTerms: fields.reuseTerms.trim(),
    color: fields.color.trim().toLowerCase(),
    geometry: fields.geometry,
  };
}

/** Designer: start a new icon as revision 1 (draft). Incomplete fields are fine. */
export function createDraft(
  state: WorkflowState,
  actor: Actor,
  input: { id: string; fields: IconFields },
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
  const asset: WorkflowAsset = {
    id,
    createdBy: actor,
    createdAt: now,
    version: 1,
    revisions: [
      {
        number: 1,
        status: "draft",
        fields: cleanFields(input.fields),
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
  fields: IconFields,
  now: string,
): WorkflowState {
  requireRole(actor, "designer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "save", "draft");
  return replaceAsset(
    state,
    withLatest(
      asset,
      { ...revision, fields: cleanFields(fields), updatedAt: now },
      { kind: "saved", revision: revision.number, at: now, by: actor },
    ),
  );
}

/** Designer: submit the working draft for review. It becomes read-only. */
export function submitRevision(
  state: WorkflowState,
  actor: Actor,
  target: Target,
  fields: IconFields,
  now: string,
): WorkflowState {
  requireRole(actor, "designer");
  const { asset, revision } = locate(state, target);
  requireStatus(revision, "submit", "draft");
  const clean = cleanFields(fields);
  const errors = submissionErrors(clean);
  if (Object.keys(errors).length > 0) {
    // Nothing is saved, so the caller keeps the user's unsaved edits on screen.
    throw new WorkflowError("VALIDATION", "Some required information is missing.", errors);
  }
  return replaceAsset(
    state,
    withLatest(
      asset,
      { ...revision, fields: clean, status: "submitted", updatedAt: now, submittedAt: now },
      { kind: "submitted", revision: revision.number, at: now, by: actor },
    ),
  );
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
  submitted: "Submitted for review",
  "changes-requested": "Changes requested",
  approved: "Revision approved",
  published: "Published to catalog",
  "revision-started": "New revision started",
};

/** Read stored state defensively; unknown shapes start empty rather than crash. */
export function parseState(raw: string | null): WorkflowState {
  if (!raw) return EMPTY_STATE;
  try {
    const value = JSON.parse(raw) as Partial<WorkflowState>;
    if (value.schemaVersion !== WORKFLOW_SCHEMA_VERSION || !Array.isArray(value.assets)) {
      return EMPTY_STATE;
    }
    return value as WorkflowState;
  } catch {
    return EMPTY_STATE;
  }
}
