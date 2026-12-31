/**
 * Typed client for the KhmerCanvas API (apps/api), used by the studio screens
 * in the browser and by the public pages on the server.
 *
 * - Every request goes to {@link STUDIO_BASE_URL} with `cache: "no-store"`, so
 *   neither Next.js nor the browser serves an old copy.
 * - Responses are checked before use: a body that does not have the expected
 *   shape becomes an {@link ApiError} with code `BAD_RESPONSE` instead of
 *   reaching the screens half-formed.
 * - Errors keep the server's `{ code, message, fieldErrors, issues }`. When no
 *   response arrived at all the code is `UNAVAILABLE`; for a write that is
 *   `uncertain`, because the server may have applied it before the
 *   connection failed. Callers re-read the record before suggesting a retry.
 *
 * No business rule lives here: the server decides, this file transports.
 */
import { validateDrawing, type Drawing } from "kbach-khmer";
import { draftLoader, type Movement } from "kbach-khmer-svg-import";
import { claimKindOf, type CulturalClaim } from "../claims";
import { API_BASE_URL, STUDIO_BASE_URL } from "./config";
import type {
  Application,
  ApplicationSummary,
  Artwork,
  AssetFields,
  AssetKind,
  ClaimDecision,
  CulturalReview,
  CulturalReviewInput,
  HistoryEvent,
  Page,
  Revision,
  RevisionStatus,
  SourceFile,
  Target,
  WorkflowRole,
} from "../workflow/model";
import { ASSET_KINDS, REVISION_STATUSES } from "../workflow/model";

/** One finding from the SVG importer, as the API passes it on. */
export interface ImportIssueLike {
  readonly code: string;
  readonly message: string;
  readonly fix?: string | undefined;
  readonly element?: string | undefined;
  readonly attribute?: string | undefined;
  readonly line?: number | undefined;
}

export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "IDENTITY_UNAVAILABLE"
  | "IDENTITY_REJECTED"
  | "VALIDATION"
  | "STALE"
  | "INVALID_STATE"
  | "NOT_FOUND"
  | "BAD_REQUEST"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "METHOD_NOT_ALLOWED"
  | "CONVERTER_UNAVAILABLE"
  | "CONVERTER_FAILED"
  | "INTERNAL"
  /** No response: the API is not running, not reachable, or blocked by CORS. */
  | "UNAVAILABLE"
  /** A response arrived but was not what this website expects. */
  | "BAD_RESPONSE";

const SERVER_CODES = new Set<string>([
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "IDENTITY_UNAVAILABLE",
  "IDENTITY_REJECTED",
  "VALIDATION",
  "STALE",
  "INVALID_STATE",
  "NOT_FOUND",
  "BAD_REQUEST",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "METHOD_NOT_ALLOWED",
  "CONVERTER_UNAVAILABLE",
  "CONVERTER_FAILED",
  "INTERNAL",
]);

const FIELD_ERROR_CODES = [
  "REQUIRED",
  "TOO_LONG",
  "TOO_SHORT",
  "INVALID_FORMAT",
  "CONTROL_CHARACTERS",
  "TAKEN",
  "RESERVED",
  "ARTWORK_INVALID",
] as const;
export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number];

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** HTTP status, or `null` when no response arrived. */
  readonly status: number | null;
  readonly fieldErrors: Readonly<Record<string, string>>;
  /** What kind of problem each field has, for translation. Older APIs send none. */
  readonly fieldErrorCodes: Readonly<Partial<Record<string, FieldErrorCode>>>;
  /** The SVG importer's findings when artwork was refused. */
  readonly issues: readonly ImportIssueLike[];
  /**
   * True when a write may or may not have been applied (the connection failed
   * after the request was sent). Re-read the record before retrying.
   */
  readonly uncertain: boolean;

  constructor(
    code: ApiErrorCode,
    message: string,
    options: {
      status?: number | null;
      fieldErrors?: Record<string, string>;
      fieldErrorCodes?: Partial<Record<string, FieldErrorCode>>;
      issues?: readonly ImportIssueLike[];
      uncertain?: boolean;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = options.status ?? null;
    this.fieldErrors = options.fieldErrors ?? {};
    this.fieldErrorCodes = options.fieldErrorCodes ?? {};
    this.issues = options.issues ?? [];
    this.uncertain = options.uncertain ?? false;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

// ---------------------------------------------------------------------------
// Response checks. Small and strict: they confirm the fields the screens use.

type Json = Record<string, unknown>;

function bad(what: string): never {
  throw new ApiError("BAD_RESPONSE", `The API returned an unexpected ${what}.`);
}

function obj(value: unknown, what: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) bad(what);
  return value as Json;
}

function str(value: unknown, what: string): string {
  if (typeof value !== "string") bad(what);
  return value;
}

function optStr(value: unknown, what: string): string | null {
  return value === null || value === undefined ? null : str(value, what);
}

function int(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isInteger(value)) bad(what);
  return value;
}

function optInt(value: unknown, what: string): number | null {
  return value === null || value === undefined ? null : int(value, what);
}

function arr(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) bad(what);
  return value;
}

function kindOf(value: unknown): AssetKind {
  if (ASSET_KINDS.includes(value as AssetKind)) return value as AssetKind;
  return bad("asset kind");
}

function statusOf(value: unknown): RevisionStatus {
  if (REVISION_STATUSES.includes(value as RevisionStatus)) return value as RevisionStatus;
  return bad("revision status");
}

function roleOf(value: unknown): WorkflowRole {
  if (value === "designer" || value === "reviewer" || value === "publisher") return value;
  if (value === "cultural-reviewer") return value;
  return bad("workflow role");
}

const EVENT_KINDS = new Set([
  "created",
  "saved",
  "artwork-replaced",
  "submitted",
  "changes-requested",
  "approved",
  "culturally-approved",
  "published",
  "revision-started",
]);

export function decodeSourceFile(value: unknown): SourceFile {
  const v = obj(value, "source file");
  return {
    fileName: str(v.fileName, "source file name"),
    sha256: str(v.sha256, "source checksum"),
    byteLength: int(v.byteLength, "source size"),
    mediaType: str(v.mediaType, "source media type"),
    converter: str(v.converter, "converter"),
    viewBox: str(v.viewBox, "source viewBox"),
    importedAt: str(v.importedAt, "import time"),
    notes: arr(v.notes, "conversion notes").map((n) => str(n, "conversion note")),
  };
}

/** A loader's movement, checked together with its drawing by the library's own rules. */
function decodeMovement(value: unknown, drawing: Drawing): Movement {
  const movement = obj(value, "artwork movement") as unknown as Movement;
  arr(movement.parts, "artwork movement").forEach((part) => {
    str(obj(part, "artwork part").name, "artwork part name");
  });
  try {
    draftLoader({ drawing, movement }, "#000000");
  } catch {
    return bad("artwork movement");
  }
  return movement;
}

export function decodeArtwork(value: unknown): Artwork | null {
  if (value === null || value === undefined) return null;
  const v = obj(value, "artwork");
  const origin = obj(v.origin, "artwork origin");
  if (origin.type !== "svg-import") bad("artwork origin");
  let drawing;
  try {
    drawing = validateDrawing(v.drawing);
  } catch {
    return bad("artwork drawing");
  }
  const kind = kindOf(v.kind);
  return {
    kind,
    drawing,
    ...(kind === "loader" ? { movement: decodeMovement(v.movement, drawing) } : {}),
    origin: { type: "svg-import", source: decodeSourceFile(origin.source) },
  };
}

/** `kind` may still be "" in a draft. */
export function decodeClaim(value: unknown): CulturalClaim {
  const v = obj(value, "cultural claim");
  const kind = v.kind === "" ? "" : claimKindOf(v.kind);
  if (kind === undefined) bad("cultural claim type");
  return {
    kind,
    statement: str(v.statement, "cultural claim"),
    source: str(v.source, "cultural claim source"),
    scope: str(v.scope, "cultural claim scope"),
  };
}

function decodeClaimDecision(value: unknown): ClaimDecision {
  const v = obj(value, "claim decision");
  if (v.decision !== "accepted" && v.decision !== "disputed" && v.decision !== "rejected") {
    bad("claim decision");
  }
  return {
    claim: int(v.claim, "claim number"),
    decision: v.decision,
    note: optStr(v.note, "claim note"),
  };
}

function decodeFields(value: unknown): AssetFields {
  const v = obj(value, "fields");
  const text = (key: string) => (v[key] === null || v[key] === undefined ? "" : str(v[key], key));
  const purpose = text("purpose");
  if (purpose !== "" && purpose !== "functional" && purpose !== "decorative") bad("purpose");
  return {
    nameEn: text("nameEn"),
    nameKm: text("nameKm"),
    purpose,
    summary: text("summary"),
    culturalClaims: arr(v.culturalClaims, "cultural claims").map(decodeClaim),
    creator: text("creator"),
    source: text("source"),
    reuseTerms: text("reuseTerms"),
    permissionEvidence: text("permissionEvidence"),
    color: text("color"),
    artwork: decodeArtwork(v.artwork),
  };
}

function decodeCulturalReview(value: unknown): CulturalReview | null {
  if (value === null || value === undefined) return null;
  const v = obj(value, "cultural review");
  if (v.decision !== "approved" && v.decision !== "changes-requested") bad("cultural decision");
  return {
    decision: v.decision,
    reviewerName: str(v.reviewerName, "cultural reviewer"),
    reviewedOn: str(v.reviewedOn, "cultural review date"),
    evidence: str(v.evidence, "cultural review evidence"),
    note: optStr(v.note, "cultural review note"),
    claims: arr(v.claims, "claim decisions").map(decodeClaimDecision),
    recordedBy: str(v.recordedBy, "audit identity"),
    recordedAt: str(v.recordedAt, "time"),
  };
}

function decodeRevision(value: unknown): Revision {
  const v = obj(value, "revision");
  return {
    number: int(v.number, "revision number"),
    status: statusOf(v.status),
    fields: decodeFields(v.fields),
    createdAt: str(v.createdAt, "time"),
    updatedAt: str(v.updatedAt, "time"),
    submittedAt: optStr(v.submittedAt, "time"),
    decidedAt: optStr(v.decidedAt, "time"),
    culturallyApprovedAt: optStr(v.culturallyApprovedAt, "time"),
    publishedAt: optStr(v.publishedAt, "time"),
    culturalReview: decodeCulturalReview(v.culturalReview),
  };
}

function decodeEvent(value: unknown): HistoryEvent {
  const v = obj(value, "history entry");
  const by = obj(v.by, "history actor");
  if (!EVENT_KINDS.has(v.kind as string)) bad("history entry kind");
  return {
    id: int(v.id, "history id"),
    kind: v.kind as HistoryEvent["kind"],
    revision: int(v.revision, "history revision"),
    at: str(v.at, "time"),
    by: { role: roleOf(by.role), name: str(by.name, "audit identity") },
    comment: optStr(v.comment, "comment"),
    artworkKey: optStr(v.artworkKey, "artwork key"),
  };
}

export function decodeApplication(value: unknown): Application {
  const v = obj(value, "application");
  const revisions = arr(v.revisions, "revision list").map(decodeRevision);
  if (revisions.length === 0) bad("application without revisions");
  return {
    id: str(v.id, "application id"),
    kind: kindOf(v.kind),
    version: int(v.version, "version"),
    publishedRevision: optInt(v.publishedRevision, "published revision"),
    currentRevision: int(v.currentRevision, "current revision"),
    currentStatus: statusOf(v.currentStatus),
    createdAt: str(v.createdAt, "time"),
    createdBy: str(v.createdBy, "audit identity"),
    updatedAt: str(v.updatedAt, "time"),
    updatedBy: str(v.updatedBy, "audit identity"),
    revisions,
    history: arr(v.history, "history").map(decodeEvent),
  };
}

/** A preview is optional: a row stays usable when its drawing is missing or unreadable. */
function decodePreview(value: unknown): Drawing | null {
  if (value === null || value === undefined) return null;
  try {
    return validateDrawing(value);
  } catch {
    return null;
  }
}

export function decodeSummary(value: unknown): ApplicationSummary {
  const v = obj(value, "list row");
  return {
    id: str(v.id, "application id"),
    kind: kindOf(v.kind),
    version: int(v.version, "version"),
    publishedRevision: optInt(v.publishedRevision, "published revision"),
    revision: int(v.revision, "revision number"),
    status: statusOf(v.status),
    nameEn: optStr(v.nameEn, "name") ?? "",
    nameKm: optStr(v.nameKm, "name") ?? "",
    color: optStr(v.color, "color") ?? "",
    drawing: decodePreview(v.drawing),
    submittedAt: optStr(v.submittedAt, "time"),
    decidedAt: optStr(v.decidedAt, "time"),
    culturallyApprovedAt: optStr(v.culturallyApprovedAt, "time"),
    updatedAt: str(v.updatedAt, "time"),
  };
}

export function decodePage<T>(value: unknown, item: (v: unknown) => T): Page<T> {
  const v = obj(value, "page");
  return {
    items: arr(v.items, "page items").map(item),
    page: int(v.page, "page number"),
    size: int(v.size, "page size"),
    totalItems: int(v.totalItems, "total count"),
    totalPages: int(v.totalPages, "page count"),
  };
}

/** `POST /api/sources` response. */
export interface StoredSource {
  readonly sha256: string;
  readonly byteLength: number;
  readonly mediaType: string;
  readonly fileName: string;
  readonly createdAt: string;
  /** False when identical bytes were already stored. */
  readonly created: boolean;
}

function decodeStoredSource(value: unknown): StoredSource {
  const v = obj(value, "stored file");
  const sha256 = str(v.sha256, "checksum");
  if (!/^[0-9a-f]{64}$/.test(sha256)) bad("checksum");
  return {
    sha256,
    byteLength: int(v.byteLength, "file size"),
    mediaType: str(v.mediaType, "media type"),
    fileName: str(v.fileName, "file name"),
    createdAt: str(v.createdAt, "time"),
    created: v.created === true,
  };
}

/** `POST /api/sources/{sha256}/conversions` response. */
export type ServerConversion =
  | {
      readonly ok: true;
      readonly artwork: Artwork;
      readonly color: string;
      readonly notes: readonly ImportIssueLike[];
    }
  | {
      readonly ok: false;
      readonly issues: readonly ImportIssueLike[];
      readonly notes: readonly ImportIssueLike[];
    };

function decodeIssue(value: unknown): ImportIssueLike {
  const v = obj(value, "importer finding");
  return {
    code: str(v.code, "finding code"),
    message: str(v.message, "finding message"),
    fix: optStr(v.fix, "finding fix") ?? undefined,
    element: optStr(v.element, "finding element") ?? undefined,
    attribute: optStr(v.attribute, "finding attribute") ?? undefined,
    line: optInt(v.line, "finding line") ?? undefined,
  };
}

function decodeConversion(value: unknown): ServerConversion {
  const v = obj(value, "conversion");
  const notes = arr(v.notes ?? [], "conversion notes").map(decodeIssue);
  if (v.ok === true) {
    const artwork = decodeArtwork(v.artwork);
    if (!artwork) bad("conversion without artwork");
    return { ok: true, artwork, color: str(v.color, "color"), notes };
  }
  return { ok: false, issues: arr(v.issues ?? [], "conversion issues").map(decodeIssue), notes };
}

// ---------------------------------------------------------------------------
// Transport

/** An API address under `base`: Studio and the public catalog can use different ones. */
function apiUrl(
  base: string,
  path: string,
  query?: Record<string, string | number | undefined>,
): string {
  const url = `${base}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    // Pasted Khmer text can have zero-width spaces between words. The API splits
    // a search at spaces it can see, so it gets those.
    const text = String(value ?? "").replaceAll("\u200b", " ");
    if (text !== "") params.set(key, text);
  }
  const search = params.toString();
  return search ? `${url}?${search}` : url;
}

function statusCode(status: number): ApiErrorCode {
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "STALE";
  if (status === 422) return "VALIDATION";
  if (status === 413) return "PAYLOAD_TOO_LARGE";
  if (status === 502 || status === 503 || status === 504) return "UNAVAILABLE";
  if (status >= 500) return "INTERNAL";
  return "BAD_REQUEST";
}

async function errorFrom(response: Response, method: string): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON: a proxy page or an unrelated server on this port.
  }
  if (
    typeof body === "object" &&
    body !== null &&
    SERVER_CODES.has((body as Json).code as string)
  ) {
    const v = body as Json;
    const fieldErrors: Record<string, string> = {};
    if (typeof v.fieldErrors === "object" && v.fieldErrors !== null) {
      for (const [key, text] of Object.entries(v.fieldErrors as Json)) {
        if (typeof text === "string") fieldErrors[key] = text;
      }
    }
    const fieldErrorCodes: Partial<Record<string, FieldErrorCode>> = {};
    if (typeof v.fieldErrorCodes === "object" && v.fieldErrorCodes !== null) {
      for (const [key, value] of Object.entries(v.fieldErrorCodes as Json)) {
        const known = FIELD_ERROR_CODES.find((code) => code === value);
        if (known) fieldErrorCodes[key] = known;
      }
    }
    let issues: ImportIssueLike[];
    try {
      issues = Array.isArray(v.issues) ? v.issues.map(decodeIssue) : [];
    } catch {
      issues = [];
    }
    return new ApiError(
      v.code as ApiErrorCode,
      typeof v.message === "string" ? v.message : `Request failed (${response.status}).`,
      { status: response.status, fieldErrors, fieldErrorCodes, issues },
    );
  }
  const code = statusCode(response.status);
  return new ApiError(
    code,
    code === "UNAVAILABLE"
      ? `The KhmerCanvas API is unavailable (HTTP ${response.status}).`
      : `The API answered HTTP ${response.status} without an error description.`,
    // A gateway error on a write says nothing about whether it was applied.
    { status: response.status, uncertain: code === "UNAVAILABLE" && method !== "GET" },
  );
}

interface RequestOptions {
  readonly query?: Record<string, string | number | undefined>;
  readonly json?: unknown;
  readonly form?: FormData;
  readonly signal?: AbortSignal | undefined;
  /** `Accept` header; JSON unless a file is downloaded. */
  readonly accept?: string;
}

// The Studio gate loads this per-session token before mounting any private screen.
// The session cookie itself stays HttpOnly. Neither value belongs in browser storage.
let csrfToken: string | null = null;
export const STUDIO_ACCESS_CHANGED = "khmercanvas:studio-access-changed";

/**
 * How long a Studio screen waits for its data, in milliseconds. Only for
 * reading: stopping a save or an upload would leave its result unknown.
 */
const LONGEST_READ = 15_000;

const unreachable = (method: string) =>
  new ApiError(
    "UNAVAILABLE",
    `The KhmerCanvas API at ${API_BASE_URL} could not be reached. Check that it is running.`,
    { uncertain: method !== "GET" },
  );

/** The signal of a request, with the time limit for reading data. Files may take longer. */
function signalFor(method: string, { signal, accept }: RequestOptions): AbortSignal | null {
  if (method !== "GET" || accept) return signal ?? null;
  const limit = AbortSignal.timeout(LONGEST_READ);
  return signal ? AbortSignal.any([signal, limit]) : limit;
}

async function send(method: "GET" | "POST" | "PUT", path: string, options: RequestOptions = {}) {
  const headers: Record<string, string> = { Accept: options.accept ?? "application/json" };
  if (method !== "GET" && csrfToken) headers["X-CSRF-TOKEN"] = csrfToken;
  let body: BodyInit | undefined;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  } else if (options.form) {
    body = options.form;
  }
  let response: Response;
  try {
    response = await fetch(apiUrl(STUDIO_BASE_URL, path, options.query), {
      method,
      credentials: "include",
      headers,
      body: body ?? null,
      cache: "no-store",
      signal: signalFor(method, options),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw unreachable(method);
  }
  if (!response.ok) {
    if (
      (response.status === 401 || response.status === 403) &&
      path !== "/api/studio/session" &&
      typeof window !== "undefined"
    ) {
      // Recheck membership and the CSRF token. Never replay a write automatically.
      window.dispatchEvent(new Event(STUDIO_ACCESS_CHANGED));
    }
    throw await errorFrom(response, method);
  }
  return response;
}

async function call<T>(
  method: "GET" | "POST" | "PUT",
  path: string,
  decode: (value: unknown) => T,
  options: RequestOptions = {},
): Promise<T> {
  const response = await send(method, path, options);
  let value: unknown;
  try {
    value = await response.json();
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") throw unreachable(method);
    throw new ApiError("BAD_RESPONSE", "The API returned a response that is not JSON.", {
      status: response.status,
    });
  }
  return decode(value);
}

const enc = encodeURIComponent;

function revisionPath(target: Target): string {
  return `/api/applications/${enc(target.assetId)}/revisions/${target.revision}`;
}

/** Text fields and artwork exactly as the API's `DraftFields` expects them. */
function fieldsBody(fields: AssetFields) {
  return { ...fields };
}

export interface ListQuery {
  readonly q?: string;
  readonly kind?: AssetKind | undefined;
  readonly status?: RevisionStatus | undefined;
  readonly page?: number;
  readonly size?: number;
}

export const applicationsApi = {
  list(query: ListQuery, signal?: AbortSignal) {
    return call("GET", "/api/applications", (v) => decodePage(v, decodeSummary), {
      query: { ...query },
      signal,
    });
  },
  reviewQueue(query: Omit<ListQuery, "q" | "status">, signal?: AbortSignal) {
    return call("GET", "/api/applications/queues/review", (v) => decodePage(v, decodeSummary), {
      query: { ...query },
      signal,
    });
  },
  culturalQueue(query: Omit<ListQuery, "q" | "status">, signal?: AbortSignal) {
    return call(
      "GET",
      "/api/applications/queues/cultural-review",
      (v) => decodePage(v, decodeSummary),
      { query: { ...query }, signal },
    );
  },
  publishQueue(query: Omit<ListQuery, "q" | "status">, signal?: AbortSignal) {
    return call("GET", "/api/applications/queues/publish", (v) => decodePage(v, decodeSummary), {
      query: { ...query },
      signal,
    });
  },
  get(id: string, signal?: AbortSignal) {
    return call("GET", `/api/applications/${enc(id)}`, decodeApplication, { signal });
  },
  create(input: { id: string; kind: AssetKind; fields: AssetFields }) {
    return call("POST", "/api/applications", decodeApplication, {
      json: { id: input.id, kind: input.kind, fields: fieldsBody(input.fields) },
    });
  },
  saveDraft(target: Target, fields: AssetFields) {
    return call("PUT", revisionPath(target), decodeApplication, {
      json: { expectedVersion: target.expectedVersion, fields: fieldsBody(fields) },
    });
  },
  submit(target: Target, fields: AssetFields) {
    return call("POST", `${revisionPath(target)}/submit`, decodeApplication, {
      json: { expectedVersion: target.expectedVersion, fields: fieldsBody(fields) },
    });
  },
  requestChanges(target: Target, reason: string) {
    return call("POST", `${revisionPath(target)}/request-changes`, decodeApplication, {
      json: { expectedVersion: target.expectedVersion, reason },
    });
  },
  approve(target: Target, note: string) {
    return call("POST", `${revisionPath(target)}/approve`, decodeApplication, {
      json: { expectedVersion: target.expectedVersion, note },
    });
  },
  reviewCulturally(target: Target, input: CulturalReviewInput) {
    return call("POST", `${revisionPath(target)}/cultural-review`, decodeApplication, {
      json: { expectedVersion: target.expectedVersion, ...input },
    });
  },
  /** Start revision n+1 as a copy of revision `target.revision`. */
  startRevision(target: Target) {
    return call("POST", `/api/applications/${enc(target.assetId)}/revisions`, decodeApplication, {
      json: { expectedVersion: target.expectedVersion, from: target.revision },
    });
  },
  publish(target: Target) {
    return call("POST", `${revisionPath(target)}/publish`, decodeApplication, {
      json: { expectedVersion: target.expectedVersion },
    });
  },
};

export const sourcesApi = {
  /** Upload the original bytes. Idempotent: the same bytes are stored once. */
  upload(bytes: Uint8Array, fileName: string) {
    const form = new FormData();
    form.append(
      "file",
      new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/svg+xml" }),
      fileName,
    );
    return call("POST", "/api/sources", decodeStoredSource, { form });
  },
  convert(sha256: string, kind: AssetKind) {
    return call("POST", `/api/sources/${enc(sha256)}/conversions`, decodeConversion, {
      query: { kind },
    });
  },
  /** The exact stored bytes (served as an attachment; never displayed). */
  async download(sha256: string): Promise<Uint8Array> {
    const response = await send("GET", `/api/sources/${enc(sha256)}`, {
      accept: "application/octet-stream, */*",
    });
    return new Uint8Array(await response.arrayBuffer());
  },
};

// ---------------------------------------------------------------------------
// Studio authentication and membership

export const STUDIO_ROLES = [
  "DESIGNER",
  "REVIEWER",
  "CULTURAL_REVIEWER",
  "PUBLISHER",
  "ADMIN",
] as const;
export type StudioRole = (typeof STUDIO_ROLES)[number];

export interface StudioIdentity {
  readonly id: string;
  readonly displayName: string;
}

export interface StudioMember extends StudioIdentity {
  readonly roles: readonly StudioRole[];
  readonly active: boolean;
}

export interface StudioSession {
  /** With `meakea`, people open Studio from the MEAKEA portal or scan a code with its app. */
  readonly mode: "meakea" | "disabled";
  readonly member: StudioMember | null;
}

/** Whether Studio has members and roles. */
export function hasSignIn({ mode }: Pick<StudioSession, "mode">): boolean {
  return mode === "meakea";
}

/** The single-use code that a launch adds to the address. */
export interface LaunchTicket {
  readonly code: string;
  readonly appId: string;
}

/** A sign-in that waits for a scan. `link` is what the QR code shows. */
export interface QrCode {
  readonly id: string;
  readonly link: string;
  readonly expiresInSeconds: number;
}

const QR_STATES = ["waiting", "scanned", "confirmed", "rejected", "expired"] as const;

export interface QrProgress {
  readonly state: (typeof QR_STATES)[number];
}

function decodeQrCode(value: unknown): QrCode {
  const v = obj(value, "QR code");
  const link = str(v.link, "QR code address");
  // It also becomes a link on the page, so it must open the MEAKEA app and nothing else.
  if (!link.startsWith("meakea://")) bad("QR code address");
  return { id: str(v.id, "QR code ID"), link, expiresInSeconds: int(v.expiresInSeconds, "time") };
}

function decodeQrProgress(value: unknown): QrProgress {
  const v = obj(value, "QR sign-in");
  const state = QR_STATES.find((known) => known === v.state);
  if (!state) return bad("QR sign-in state");
  // Confirming signs this browser in, which also changes the protection token.
  if (state === "confirmed" && !decodeSession(v.session).member) bad("Studio sign-in response");
  return { state };
}

function decodeIdentity(value: unknown): StudioIdentity {
  const v = obj(value, "Studio identity");
  if (!v.id || !v.displayName) bad("Studio identity");
  return { id: str(v.id, "member ID"), displayName: str(v.displayName, "member name") };
}

function decodeMember(value: unknown): StudioMember {
  const v = obj(value, "Studio member");
  const roles = arr(v.roles, "member roles").map((role) => {
    if (!STUDIO_ROLES.includes(role as StudioRole)) bad("member role");
    return role as StudioRole;
  });
  if (typeof v.active !== "boolean" || roles.length === 0) bad("Studio membership");
  return { ...decodeIdentity(value), active: v.active, roles };
}

function decodeSession(value: unknown, signal?: AbortSignal): StudioSession {
  const v = obj(value, "Studio session");
  const { mode } = v;
  if (mode !== "meakea" && mode !== "disabled") return bad("Studio mode");
  const member = v.member == null ? null : decodeMember(v.member);
  if (member && (!hasSignIn({ mode }) || !member.active)) bad("Studio session");
  const token = optStr(v.csrfToken, "session protection token");
  if (hasSignIn({ mode }) && !token) bad("session protection token");
  signal?.throwIfAborted();
  csrfToken = token;
  return { mode, member };
}

export const studioApi = {
  session(signal?: AbortSignal) {
    return call("GET", "/api/studio/session", (v) => decodeSession(v, signal), { signal });
  },
  /** Finish a launch from the MEAKEA portal. Spring exchanges the code; the app key stays there. */
  async signInFromMeakea({ code, appId }: LaunchTicket) {
    const session = await call("POST", "/api/studio/callback", decodeSession, {
      json: { code, appId },
    });
    if (!session.member) bad("Studio sign-in response");
    return session;
  },
  /** Ask MEAKEA for a code to scan. It replaces this browser's earlier one. */
  startQr() {
    return call("POST", "/api/studio/qr", decodeQrCode);
  },
  /** `confirmed` means that this browser is signed in now. */
  checkQr(id: string, signal?: AbortSignal) {
    return call("POST", "/api/studio/qr/status", decodeQrProgress, { json: { id }, signal });
  },
  async cancelQr(id: string) {
    await send("POST", "/api/studio/qr/cancel", { json: { id } });
  },
  async signOut() {
    await send("POST", "/api/studio/logout");
    csrfToken = null;
  },
  members(signal?: AbortSignal) {
    return call("GET", "/api/studio/members", (v) => arr(v, "members").map(decodeMember), {
      signal,
    });
  },
  saveMember({ id, displayName, roles, active }: StudioMember) {
    return call("PUT", `/api/studio/members/${enc(id)}`, decodeMember, {
      json: { displayName, roles, active },
    });
  },
};

/** For tests and error messages. */
export { apiUrl };
