/**
 * Asset submission, review and publication workflow: the shapes the website
 * receives from the KhmerCanvas API, plus small read-only helpers.
 *
 * The API (`apps/api`) is the only authority. Every status change, permission
 * check, validation and visibility rule runs on the server; the website sends
 * the exact revision and `expectedVersion` it showed and then displays what
 * the server returned. Nothing here changes a record.
 *
 * Workflow labels record the capacity in which a member acted. Access is
 * enforced by the API, separately from these historical labels.
 *
 * Three different "reviews" exist and must not be confused:
 * - the technical decision (changes requested / approved), a visual and
 *   technical check of the submission,
 * - the cultural decision (`culturalReview`), recorded on an approved
 *   revision; the API refuses to publish without its approval, and
 * - the library's `review.status`, reserved for assets in a package release.
 *   Published workflow assets keep `"not-reviewed"` there.
 */
import { isHexColor, type Drawing, type IconPurpose } from "kbach-khmer";
import type { Movement } from "kbach-khmer-svg-import";
import type { Messages } from "../../i18n/messages";
import type { ApiError, FieldErrorCode } from "../api/client";
import { isBlankClaim, type CulturalClaim } from "../claims";
import type { Repeat } from "../drawing-view";

/** The workflow steps, as the API labels them in the history. */
export type WorkflowRole = "designer" | "reviewer" | "cultural-reviewer" | "publisher";

export const WORKFLOW_VIEWS: readonly {
  id: WorkflowRole;
  href: string;
}[] = [
  {
    id: "designer",
    href: "/studio/designer",
  },
  {
    id: "reviewer",
    href: "/studio/review",
  },
  {
    id: "cultural-reviewer",
    href: "/studio/cultural-review",
  },
  {
    id: "publisher",
    href: "/studio/publish",
  },
];

export type AssetKind = "icon" | "horizontal-border" | "repeating-pattern" | "loader";

export const ASSET_KINDS: readonly AssetKind[] = [
  "icon",
  "horizontal-border",
  "repeating-pattern",
  "loader",
];

/** How a drawing of each kind is repeated. */
export const KIND_REPEAT: Record<AssetKind, Repeat> = {
  icon: "once",
  "horizontal-border": "row",
  "repeating-pattern": "area",
  loader: "once",
};

/** The word an ID ends with. An icon's needs none. */
const ID_SUFFIX: Record<AssetKind, string> = {
  icon: "",
  "horizontal-border": "border",
  "repeating-pattern": "pattern",
  loader: "loader",
};

/**
 * Status of one revision.
 * - draft: editable by the designer, private.
 * - submitted: read-only, waiting for a reviewer.
 * - changes-requested: read-only, the reviewer's reason is attached.
 * - approved: technically approved and still private. Waits for the cultural
 *   reviewer until `culturallyApprovedAt` is set, then for a publisher.
 * - published: the revision visitors see.
 * - superseded: was published, replaced by a later published revision.
 */
export type RevisionStatus =
  "draft" | "submitted" | "changes-requested" | "approved" | "published" | "superseded";

export const REVISION_STATUSES: readonly RevisionStatus[] = [
  "draft",
  "submitted",
  "changes-requested",
  "approved",
  "published",
  "superseded",
];

/** The original SVG file kept by the API as source evidence. */
export interface SourceFile {
  readonly fileName: string;
  /** Lowercase hex SHA-256 of the file's exact bytes, computed by the server. */
  readonly sha256: string;
  readonly byteLength: number;
  readonly mediaType: string;
  /** Converter and rule version, e.g. "kbach-khmer-svg-import/4". */
  readonly converter: string;
  /** The file's own viewBox, as found, e.g. "0 0 24 24". */
  readonly viewBox: string;
  readonly importedAt: string;
  /** Notes from the conversion (skipped invisible shapes, ignored editor data). */
  readonly notes: readonly string[];
}

/** Converted geometry plus the stored file it came from, as the API returns it. */
export interface Artwork {
  readonly kind: AssetKind;
  /** Drawing area (the SVG viewBox, moved to 0,0) and shapes in document order. */
  readonly drawing: Drawing;
  /** How the parts move. Always there for a loader, never for another kind. */
  readonly movement?: Movement;
  readonly origin: { readonly type: "svg-import"; readonly source: SourceFile };
}

/** Fields the designer edits. Strings may be empty while a draft is incomplete. */
export interface AssetFields {
  /** Working name in English. */
  readonly nameEn: string;
  /** Optional: a Khmer name is never invented; it is entered by a person. */
  readonly nameKm: string;
  /** Icons only; always "" for other kinds. */
  readonly purpose: IconPurpose | "";
  readonly summary: string;
  /** Optional. Each is reviewed on its own; accepted claims become public. */
  readonly culturalClaims: readonly CulturalClaim[];
  readonly creator: string;
  readonly source: string;
  readonly reuseTerms: string;
  /** Where the creator's permission can be checked. Never public. */
  readonly permissionEvidence: string;
  /** Default color, `#rrggbb`. Set from the imported file. */
  readonly color: string;
  readonly artwork: Artwork | null;
}

export const EMPTY_FIELDS: AssetFields = {
  nameEn: "",
  nameKm: "",
  purpose: "",
  summary: "",
  culturalClaims: [],
  creator: "",
  source: "",
  reuseTerms: "",
  permissionEvidence: "",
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
  | "culturally-approved"
  | "published"
  | "revision-started";

export interface HistoryEvent {
  readonly id: number;
  readonly kind: HistoryEventKind;
  readonly revision: number;
  readonly at: string;
  /** `role` is the workflow step; `name` is the API's audit identity, not a person. */
  readonly by: { readonly role: WorkflowRole; readonly name: string };
  /** Reviewer's reason when changes were requested; optional note otherwise. */
  readonly comment: string | null;
  /** `sha256:<hex>` of the artwork a submission or approval covers. */
  readonly artworkKey: string | null;
}

export interface Revision {
  readonly number: number;
  readonly status: RevisionStatus;
  readonly fields: AssetFields;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly submittedAt: string | null;
  readonly decidedAt: string | null;
  /** When the cultural approval was recorded, or `null` without one. */
  readonly culturallyApprovedAt: string | null;
  readonly publishedAt: string | null;
  readonly culturalReview: CulturalReview | null;
}

export const CLAIM_VERDICTS = ["accepted", "disputed", "rejected"] as const;
export type ClaimVerdict = (typeof CLAIM_VERDICTS)[number];

/** The cultural reviewer's decision on one claim. */
export interface ClaimDecision {
  /** Counted from 1 in the revision's `culturalClaims`. */
  readonly claim: number;
  readonly decision: ClaimVerdict;
  /** Required unless accepted. Private. */
  readonly note: string | null;
}

/** The recorded cultural decision on one revision. Never shown to visitors in full. */
export interface CulturalReview {
  readonly decision: "approved" | "changes-requested";
  /** The person who made the judgement; `recordedBy` is the member who entered it. */
  readonly reviewerName: string;
  /** ISO date. */
  readonly reviewedOn: string;
  readonly evidence: string;
  readonly note: string | null;
  /** An approval decides every claim; a change request may leave some out. */
  readonly claims: readonly ClaimDecision[];
  readonly recordedBy: string;
  readonly recordedAt: string;
}

/** What a cultural reviewer sends. */
export interface CulturalReviewInput {
  readonly decision: CulturalReview["decision"];
  readonly reviewerName: string;
  readonly reviewedOn: string;
  readonly evidence: string;
  readonly note: string;
  readonly claims: readonly { claim: number; decision: ClaimVerdict; note: string }[];
}

/** The part of a revision or list row that says how far it has come. */
export interface Progress {
  readonly status: RevisionStatus;
  readonly culturallyApprovedAt?: string | null | undefined;
}

/** One application with every revision and its history (`ApplicationResponse`). */
export interface Application {
  readonly id: string;
  readonly kind: AssetKind;
  /** Increases with every change; writes send it back as `expectedVersion`. */
  readonly version: number;
  readonly publishedRevision: number | null;
  readonly currentRevision: number;
  readonly currentStatus: RevisionStatus;
  readonly createdAt: string;
  /** Stable member ID in the simulator, or `local-dev` for local records. */
  readonly createdBy: string;
  readonly updatedAt: string;
  readonly updatedBy: string;
  readonly revisions: readonly Revision[];
  readonly history: readonly HistoryEvent[];
}

/** A row in the application list and the queues: the working revision. */
export interface ApplicationSummary {
  readonly id: string;
  readonly kind: AssetKind;
  readonly version: number;
  readonly publishedRevision: number | null;
  readonly revision: number;
  readonly status: RevisionStatus;
  readonly nameEn: string;
  readonly nameKm: string;
  readonly color: string;
  /** For the row's preview. `null` when there is no artwork, or none this page can draw. */
  readonly drawing: Drawing | null;
  readonly submittedAt: string | null;
  readonly decidedAt: string | null;
  readonly culturallyApprovedAt: string | null;
  readonly updatedAt: string;
}

/** One page of a list. `page` counts from 0. */
export interface Page<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly totalItems: number;
  readonly totalPages: number;
}

/** Identifies the exact record a screen acted on. */
export interface Target {
  readonly assetId: string;
  readonly revision: number;
  readonly expectedVersion: number;
}

/** A problem with one field: found by this website (`workflow.issue.*`), or by the API. */
export type FieldProblem =
  | { readonly issue: keyof Messages["workflow"]["issue"] }
  | {
      /** `null` when the API gave no code, or one this website does not know. */
      readonly code: FieldErrorCode | null;
      /** The API's own English sentence. */
      readonly detail: string;
    };

/** The API's problems, by request field. */
export function problemsOf(error: ApiError): Record<string, FieldProblem> {
  return Object.fromEntries(
    Object.entries(error.fieldErrors).map(([field, detail]) => [
      field,
      { code: error.fieldErrorCodes[field] ?? null, detail },
    ]),
  );
}

/** Problems keyed by request field (`nameEn`, `artwork`, `id`, `reason`, …). */
export type FieldErrors = Partial<
  Record<keyof AssetFields | "id" | "kind" | "reason" | ClaimField, FieldProblem>
>;

/** One part of one claim, counted from 1, as the API names it. */
export type ClaimField = `culturalClaims.${number}.${keyof CulturalClaim}`;

// ---------------------------------------------------------------------------
// Read-only helpers

/** Catch incomplete submissions together before creating a draft. The API still validates all writes. */
export function submissionIssues(kind: AssetKind, id: string, fields: AssetFields): FieldErrors {
  const issues: FieldErrors = {};
  if (!fields.artwork) issues.artwork = { issue: "artwork" };
  if (!isHexColor(fields.color)) issues.color = { issue: "color" };
  if (!fields.nameEn.trim()) issues.nameEn = { issue: "nameEn" };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 128 || id.startsWith("dev-")) {
    issues.id = { issue: "id" };
  }
  if (kind === "icon" && !fields.purpose) issues.purpose = { issue: "purpose" };
  if (!fields.creator.trim()) issues.creator = { issue: "creator" };
  if (!fields.source.trim()) issues.source = { issue: "source" };
  fields.culturalClaims.forEach((claim, index) => {
    if (isBlankClaim(claim)) return;
    const key = `culturalClaims.${index + 1}` as const;
    if (!claim.kind) issues[`${key}.kind`] = { issue: "claimKind" };
    if (!claim.statement.trim()) issues[`${key}.statement`] = { issue: "claimStatement" };
    if (!claim.source.trim()) issues[`${key}.source`] = { issue: "claimSource" };
    if (!claim.scope.trim()) issues[`${key}.scope`] = { issue: "claimScope" };
  });
  if (!fields.reuseTerms.trim()) issues.reuseTerms = { issue: "reuseTerms" };
  if (!fields.permissionEvidence.trim()) {
    issues.permissionEvidence = { issue: "permissionEvidence" };
  }
  return issues;
}

/** The working revision (the last one). */
export function latestRevision(app: Application): Revision {
  const found =
    app.revisions.find((revision) => revision.number === app.currentRevision) ??
    app.revisions.at(-1);
  if (!found) throw new Error(`Application ${app.id} has no revisions.`);
  return found;
}

export function getRevision(app: Application, number: number): Revision | undefined {
  return app.revisions.find((revision) => revision.number === number);
}

/** The most recent reviewer comment asking for changes. */
export function latestChangeRequest(app: Application): HistoryEvent | undefined {
  return [...app.history].reverse().find((event) => event.kind === "changes-requested");
}

/** The approval event of a revision, if it was approved. */
export function approvalOf(app: Application, number: number): HistoryEvent | undefined {
  return [...app.history]
    .reverse()
    .find((event) => event.kind === "approved" && event.revision === number);
}

/** The target for acting on the working revision of the record as shown. */
export function targetOf(app: Application, revision = app.currentRevision): Target {
  return { assetId: app.id, revision, expectedVersion: app.version };
}

/**
 * Identifies an artwork's exact content: the stored source file's checksum,
 * as the API records it on submissions and approvals.
 */
export function artworkKey(artwork: Artwork | null): string {
  return artwork ? `sha256:${artwork.origin.source.sha256}` : "none";
}

/** Who acts next on the working revision, for "what happens next" messages. */
export function nextActor({ status, culturallyApprovedAt }: Progress): WorkflowRole | null {
  switch (status) {
    case "draft":
    case "changes-requested":
      return "designer";
    case "submitted":
      return "reviewer";
    case "approved":
      return culturallyApprovedAt ? "publisher" : "cultural-reviewer";
    default:
      return null;
  }
}

/**
 * A suggested asset ID from the working name: lowercase letters, digits and
 * single hyphens, as the API requires. IDs starting with `dev-` are reserved
 * for test shapes, so such a name gets an `asset-` prefix.
 */
export function suggestId(nameEn: string, kind: AssetKind = "icon"): string {
  const slug = nameEn
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  if (slug === "") return "";
  const id = slug.startsWith("dev-") || slug === "dev" ? `asset-${slug}` : slug;
  const suffix = ID_SUFFIX[kind];
  return id.endsWith(suffix) ? id : `${id}-${suffix}`;
}

/**
 * The message under `workflow` for a status, telling apart the two things an
 * approved revision can wait for.
 */
export function statusKey({ status, culturallyApprovedAt }: Progress) {
  if (status !== "approved") return `status.${status}` as const;
  return culturallyApprovedAt ? "approved.ready" : "approved.waiting";
}
