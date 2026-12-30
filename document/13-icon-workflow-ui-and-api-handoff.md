# 13. Icon workflow UI and API handoff

Updated 2026-12-29. The website uses the Spring Boot API with the [local Studio pilot](15-studio-meakea-pilot.md). The original browser-only simulation is retired. Earlier sections describe the workflow specification.

This document describes what the website's submission, review and publication screens need from the future API. It covers icons and horizontal borders, both submitted as SVG files (see *Artwork and source file*). The browser-only demonstration in `apps/web` implements the same rules, so the API can be checked against it.

## What exists now

| Part | Where | Notes |
| --- | --- | --- |
| Rules (one place) | `apps/web/src/lib/workflow/model.ts` | Pure functions: every status change, permission and visibility rule. |
| Rule tests | `apps/web/src/lib/workflow/model.test.ts` | Revision transitions, stale actions, duplicate publication, public visibility. |
| Browser store | `apps/web/src/lib/workflow/store.ts` | Named operations over `localStorage`. Replace these bodies with HTTP calls. |
| Public mapping | `apps/web/src/lib/workflow/public.ts` | Turns the published revision (only) into a catalog entry. |
| Screens | `apps/web/src/app/studio/**` | Designer, reviewer and publisher screens; overview at `/studio`. |
| Public pages | `/catalog`, `/assets/[id]` | Published demo icons join the package fixtures. |
| SVG importer | `packages/svg-import` | Converts an uploaded SVG into library geometry or lists problems. Pure, deterministic, no browser globals: the API can run the same code (Node.js) or port its rules. |
| Import glue | `apps/web/src/lib/workflow/importArtwork.ts`, `hash.ts` | Builds `fields.artwork` from a successful import, with the SHA-256 of the exact bytes. |
| Source evidence | `store.ts` (`khmercanvas.demo-sources.v1`) | Original file bytes keyed by SHA-256, stored only once a draft refers to them. Replace with object storage. |

The demonstration is enabled in `next dev` and disabled in a production build (`apps/web/src/lib/workflow/flag.ts`), unless the build sets `NEXT_PUBLIC_DEMO_WORKFLOW=true`. With it disabled, `/studio` returns 404, no role switcher is rendered, and `/assets/demo-…` returns 404.

**Nothing in the simulation is security.** Roles come from a switcher, records live in one browser, and visibility is enforced by the same browser that holds the drafts. The API must enforce authentication, permissions and public visibility on the server.

## Statuses

One asset has many revisions. Only the latest revision is the working one.

| Revision status | Meaning | Who acts next | Public? |
| --- | --- | --- | --- |
| `draft` | Editable, may be incomplete. | Designer | No |
| `submitted` | Read-only, waiting for review. | Reviewer | No |
| `changes-requested` | Read-only, with the reviewer's reason. | Designer | No |
| `approved` | Read-only. Waits for the cultural decision, then for publication. | Cultural reviewer, then publisher | No |
| `published` | The revision visitors see. | — | Yes |
| `superseded` | Was published; replaced by a later one. | — | No |

The asset also records `publishedRevision` (number or `null`). Visitors always get that revision, even while a later revision is a draft, submitted or approved.

**Workflow approval is not cultural review.** The library's `review.status` records cultural review of Khmer artwork and stays `"not-reviewed"` for demonstration content, with `provenance.kind = "development-fixture"`. The library itself rejects any other combination for fixtures. A real release path (`release-snapshot` provenance, `review.status = "approved"`) needs a separate, recorded cultural review. Since 2026-12-29 Studio records that review and requires it before publication. A script now copies approved publications into the package (see the [library README](../packages/kbach-khmer/README.md#releasing-artwork)).

## Operations

Every write names the exact record the screen showed: `assetId`, `revision` (number) and `expectedVersion` (the asset's `version` when the screen loaded it). The server must reject the write if either differs (see *Conflicts*). The UI already sends both.

| Operation | Role | From → to | Request body | Notes |
| --- | --- | --- | --- | --- |
| `createDraft` | designer | — → r1 `draft` | `{ id, kind, fields }` | `id` unique, kebab-case. `kind` is `"icon"`, `"horizontal-border"`, `"repeating-pattern"` or `"loader"` and never changes. Incomplete `fields` allowed. |
| `saveDraft` | designer | `draft` → `draft` | `{ revision, expectedVersion, fields }` | Incomplete fields allowed. If the artwork differs from the previous revision's, record an `artwork-replaced` event. |
| `submitRevision` | designer | `draft` → `submitted` | `{ revision, expectedVersion, fields }` | Validates required fields and artwork (see below); saves nothing if invalid. Records the artwork key on the `submitted` event. |
| `requestChanges` | reviewer | `submitted` → `changes-requested` | `{ revision, expectedVersion, reason }` | `reason` required (UI minimum 10 characters). |
| `approveRevision` | reviewer | `submitted` → `approved` | `{ revision, expectedVersion, note? }` | Stays private. Records the artwork key: the approval covers exactly that artwork. |
| `reviewCulturally` | cultural reviewer | `approved` → `approved` or `changes-requested` | `{ revision, expectedVersion, decision, reviewerName, reviewedOn, evidence, note, claims[] {claim, decision, note} }` | One decision per revision. Approval requires `evidence` and a decision on every claim; a change request requires `note`. |
| `startRevision` | designer | `changes-requested` or `published` → new `draft` | `{ revision, expectedVersion }` | Copies the latest fields into revision n+1. Earlier revisions and comments are kept. |
| `publishRevision` | publisher | `approved` → `published` | `{ revision, expectedVersion }` | Requires a cultural approval of the same artwork. Previous published revision becomes `superseded`. Must be idempotent-safe: a repeat must not create a second entry. Refuse if the artwork key differs from the approval's. |

Suggested routes from the original handoff, kept for reference. The implemented routes use `/api/applications` for both kinds and `/api/public/assets`; see *API implementation*.

```
POST   /api/icons                                  createDraft
PUT    /api/icons/{id}/revisions/{n}               saveDraft
POST   /api/icons/{id}/revisions/{n}/submit        submitRevision
POST   /api/icons/{id}/revisions/{n}/request-changes
POST   /api/icons/{id}/revisions/{n}/approve
POST   /api/icons/{id}/revisions                   startRevision
POST   /api/icons/{id}/revisions/{n}/publish       publishRevision

GET    /api/me/icons                               designer's submissions
GET    /api/review-queue                           latest revision is submitted
GET    /api/publish-queue                          latest revision is approved
GET    /api/icons/{id}                             full record (staff only)
GET    /api/icons/{id}/revisions/{n}               one exact revision (staff only; reviewers open submitted revisions even after a later draft exists)
POST   /api/sources                                upload original SVG bytes → { sha256, byteLength }
GET    /api/sources/{sha256}                       original file (staff only), as application/octet-stream
GET    /api/public/icons                           published revisions only
GET    /api/public/icons/{id}                      published revision only, else 404
```

`expectedVersion` can travel as an `If-Match` header with an ETag instead of a body field. Borders use the same operations; rename `/api/icons` to `/api/assets` if you prefer.

### Payload fields

`fields` (strings may be empty in a draft; `artwork` may be `null`):

| Field | Required to submit | Notes |
| --- | --- | --- |
| `nameEn` | yes | Working name. |
| `nameKm` | no | Entered by a person; never machine-translated. Store NFC-normalized. |
| `purpose` | icons only | `"functional"` or `"decorative"`. Empty for borders. |
| `summary` | no | Short description. |
| `culturalClaims` | no | Up to 20 of `{ kind, statement, source, scope }`. Each one given must be complete to submit. `kind` is `"documented"`, `"advice"` or `"project-choice"`; `statement` has at most 2000 characters. Never generated. |
| `creator` | yes | Shown as the credit. |
| `source` | yes | Source drawing, or "Original drawing". |
| `reuseTerms` | yes | Free text, e.g. "Not decided". No license is implied. |
| `permissionEvidence` | yes | Where the creator's permission can be checked. Never public. |
| `color` | yes | `#rrggbb`. Set from the imported file; the designer may change it. |
| `artwork` | yes | Converted geometry and its origin (below). |

Other text fields: at most 500 characters. The server should run the same validation as `submissionErrors` in `model.ts`.

Record returned to staff screens (`WorkflowAsset`): `id`, `createdBy {role, name}`, `createdAt`, `version`, `publishedRevision`, `revisions[] {number, status, fields, createdAt, updatedAt, submittedAt?, decidedAt?, publishedAt?}`, `history[] {kind, revision, at, by {role, name}, comment?}`.

Public record: only the published revision's `fields`, its number, and the derived icon definition. Never return later revisions, comments or reviewer names to visitors.

## Artwork and source file

Designers upload an SVG; the browser converts it with `packages/svg-import` and shows a preview drawn from the converted geometry only. The draft then carries the geometry and a reference to the original file:

```json
{
  "kind": "icon",
  "drawing": {
    "width": 24,
    "height": 24,
    "shapes": [
      { "type": "rect", "x": 4, "y": 11, "width": 3, "height": 9 },
      { "type": "rect", "x": 17, "y": 11, "width": 3, "height": 9 },
      { "type": "polygon", "points": [[12, 3], [21, 10], [3, 10]] },
      { "type": "circle", "cx": 12, "cy": 15, "r": 2 },
      { "type": "rect", "x": 2, "y": 20, "width": 20, "height": 2 }
    ]
  },
  "origin": {
    "type": "svg-import",
    "source": {
      "fileName": "gate-icon.svg",
      "sha256": "f3aac616b9e178a04ba74f64ad8111475d7c99ca53d255904fa1c1ef7024fd28",
      "byteLength": 530,
      "mediaType": "image/svg+xml",
      "converter": "kbach-khmer-svg-import/1",
      "viewBox": "0 0 24 24",
      "importedAt": "2026-12-07T07:50:12.000Z",
      "notes": []
    }
  }
}
```

(`packages/svg-import/samples/icon-supported.svg`; `fields.color` is `#8b5e34`.) The `demo-sample` origin (`{ "type": "demo-sample", "sampleId": … }`) exists only for the local demo's synthetic test shapes; the API does not need to accept it.

Upload the file bytes separately (`POST /api/sources`) and keep them unchanged as evidence. The UI never displays uploaded markup; reviewers download it.

### Validations the API must repeat

The browser's checks are a convenience. On `saveDraft` (for the artwork part) and again on `submitRevision`, the server should:

1. **Size before parsing**: reject files over 256 KB (`IMPORT_LIMITS.maxBytes`) before reading them as XML.
2. **Checksum**: compute SHA-256 of the stored bytes and require it to equal `source.sha256`; `byteLength` must match.
3. **Re-run the conversion** on the stored bytes with the same converter version (`source.converter`) and the asset's `kind`, and require the result to equal `artwork.drawing`, and for a loader `artwork.movement`, exactly. This one step covers the untrusted-input rules (malformed XML, DOCTYPE and entities, processing instructions, scripts, event handlers, `href`/`url()` references, embedded HTML and images, the element and attribute allowlists, element and depth limits) and the geometry rules (no curves, holes, strokes, transparency, extra colors; inside the viewBox). Running `packages/svg-import` in Node.js is the simplest way; a Java port must reproduce it test-for-test (`packages/svg-import/test`).
4. **Geometry contract**: `validateDrawing` from the library (shape types, finite numbers, at most 256 shapes and 256 points per polygon, every shape within the drawing area).
5. **Kind rules**: icons need a square drawing area of at most 1000 units; `artwork.kind` must equal the asset's `kind`, which never changes after creation.
6. **Single color**: `fields.color` is `#rrggbb`. The file's own color is only the default.
7. **Required fields** as in the table above, including `purpose` for icons.
8. **Artwork key**: the key is `sha256:<hex>` for an imported file. Store it on the `submitted` and `approved` events. When a later save changes it, add an `artwork-replaced` event; the earlier approval no longer applies and the new artwork needs a full review.
9. **Publication**: imported artwork is not a development fixture and has not been culturally reviewed. Do not publish it by relabelling it, and do not generate code or package entries from uploaded text. *Resolved in the API:* the library contract has a third provenance kind, `catalog-publication` (`publication: "<id>/r<n>"`, `sourceSha256`, `publishedAt`, `note`), which the library accepts only with `review.status = "not-reviewed"`. The API publishes approved imports to its own public catalog with that provenance; they are served by the API, never exported from the npm package (`importPath: null`). A `release-snapshot` with a recorded cultural review remains the only path into the package and is still not designed. The browser demo, which has no API, still shows approved imports as "waiting for the release step".

## Conflicts and errors

The UI maps these codes; please return them with a JSON body `{ code, message, fieldErrors? }`.

| Code | HTTP | When | What the UI does |
| --- | --- | --- | --- |
| `STALE` | 409 | `version` or latest `revision` differs from what the screen sent (someone acted in another window, or a repeated click after success). | Explains the record changed, shows the current revision and status, offers **Refresh**. Nothing is overwritten. |
| `INVALID_STATE` | 409 | Action not allowed from the current status, e.g. publishing an already published revision. | Shows the message beside the action. |
| `VALIDATION` | 422 | Missing or invalid fields, bad or taken `id`, missing reason. `fieldErrors` keys: field names above, `id`, `reason`. | Lists the problems at the top and beside each field; the user's unsaved edits stay on screen. |
| `FORBIDDEN` | 403 | Wrong role. | Shows who may act. |
| `NOT_FOUND` | 404 | Unknown asset, **or any unpublished asset requested by a visitor**. | Same page as an unknown ID, so URLs reveal nothing. |

Duplicate publication: the server must make `publishRevision` safe to retry, for example with the version check above inside one transaction plus a unique constraint on (asset, published). A repeated request then returns `STALE` or `INVALID_STATE`, never a second catalog entry.

## Public visibility rules (server must enforce)

1. Public list and detail endpoints read **only** `publishedRevision`.
2. Drafts, submitted, changes-requested and approved revisions are never returned publicly, including later revisions of a published icon.
3. An unpublished ID returns the same 404 as an unknown ID.
4. Publishing on the website does not create a package export. Public responses should say there is no `importPath`, and the UI then hides the import example.

## Known limitations of the simulation

- One browser only: another browser or device sees none of the records. A published demo icon's URL works only where it was published.
- `/assets/demo-…` renders on request and decides in the browser whether the icon exists, so the HTTP status is 200 even when the page then shows "not found". The API version should return a real 404 from the server.
- Names in the history ("Demo designer") are fixed per role; there are no accounts.
- Approval notes are optional free text; there is no multi-reviewer or checklist step yet.
- Original files live in this browser's `localStorage` (about 5 MB in total). A file is stored only when a saved draft refers to it; "Delete demo records…" removes them.
- Imported artwork can be submitted, reviewed and approved, but not published in the demo (see validation 9).
- Records saved before the importer existed (schema 1, with a `geometry` JSON string) are migrated to schema 2 on load as `demo-sample` icons.

## API implementation

Implemented in `apps/api` on 2026-12-08 and verified with Testcontainers integration tests, an HTTP smoke script and a restart check; commands and full examples are in the [API README](../apps/api/README.md).

| Operation | Route |
| --- | --- |
| `createDraft` | `POST /api/applications` `{ id, kind, fields? }` → 201 |
| `saveDraft` | `PUT /api/applications/{id}/revisions/{n}` `{ expectedVersion, fields }` |
| `submitRevision` | `POST /api/applications/{id}/revisions/{n}/submit` `{ expectedVersion, fields }` |
| `requestChanges` | `POST /api/applications/{id}/revisions/{n}/request-changes` `{ expectedVersion, reason }` |
| `approveRevision` | `POST /api/applications/{id}/revisions/{n}/approve` `{ expectedVersion, note? }` |
| `startRevision` | `POST /api/applications/{id}/revisions` `{ expectedVersion, from }` → 201 |
| `publishRevision` | `POST /api/applications/{id}/revisions/{n}/publish` `{ expectedVersion }` |
| Staff reads | `GET /api/applications` (`q`, `kind`, `status`, `page`, `size`), `/queues/review`, `/queues/publish`, `/{id}`, `/{id}/revisions/{n}`, `/{id}/events` |
| Sources | `POST /api/sources` (multipart `file`), `GET /api/sources/{sha256}`, `POST /api/sources/{sha256}/conversions?kind=` |
| Public | `GET /api/public/assets`, `GET /api/public/assets/{id}` |

Differences from this handoff, for whoever connects the website:

- **Identity and permissions.** Simulator mode enforces role, ownership and revision state. Unauthenticated requests can receive 401 and denied actions can receive 403. Historical records retain the original audit identity.
- **Versions start at 0** and increase by one per action.
- **Artwork comes from the server.** Upload the file, then call `conversions`: the returned `artwork` is what to put in `fields.artwork`. The server re-converts the stored bytes on every save and submit, requires an exact geometry match, and rebuilds the artwork object itself. `demo-sample` artwork is refused.
- **Extra error codes:** `BAD_REQUEST` 400, `PAYLOAD_TOO_LARGE` 413, `UNSUPPORTED_MEDIA_TYPE` 415, `METHOD_NOT_ALLOWED` 405, `CONVERTER_UNAVAILABLE` 503, `CONVERTER_FAILED` 502, `INTERNAL` 500. `VALIDATION` may carry `issues` (the importer's list) besides `fieldErrors`.
- **Public entries** carry the validated library definition (`asset`) and publication evidence (`publication`: record, source SHA-256, converter, workflow approval time and scope, `culturalReview` as `"approved"`, `"not-reviewed"` or, on a demo server, `"test-review"`, and `culturallyReviewedOn`), and the accepted `culturalClaims`. They omit other claims, `permissionEvidence`, history, comments, source links and the cultural reviewer's name and evidence.

## Website integration

Connected on 2026-12-08. The website no longer keeps workflow records in the browser.

**Configuration.** One setting, `NEXT_PUBLIC_KHMERCANVAS_API_URL` (default `http://localhost:8085`), used by the studio in the browser and by the catalog and asset pages on the Next.js server. It is inlined at build time. The API's CORS setting must allow the website's origin (`http://localhost:3000` by default). No Next.js route handlers sit in between and no workflow rule lives in the website.

**Identity.** The simulator signs team members into Studio. Designer, reviewer, publisher and admin access follow local membership. Spring Boot checks each action. Workflow events record the acting role and member UUID. Public browsing and export stay anonymous. The earlier no-sign-in workflow remains available in explicit local mode.

**Mapping.**

| Screen | Calls |
| --- | --- |
| Submissions list | `GET /api/applications?q&kind&status&page&size` |
| Import artwork | local `importSvg` preview → `POST /api/sources` (original bytes) → `POST /api/sources/{sha}/conversions?kind=`; only the API's artwork is saved |
| Draft form | `POST /api/applications` (first save), `PUT …/revisions/{n}`, `POST …/revisions/{n}/submit` |
| New revision | `POST /api/applications/{id}/revisions { expectedVersion, from }` |
| Review queue / decision | `GET /queues/review`; `GET /api/applications/{id}` then `…/request-changes` or `…/approve` on the revision in the URL |
| Publish queue / publish | `GET /queues/publish`; `POST …/revisions/{n}/publish` |
| Catalog, asset page | `GET /api/public/assets?q&kind&page&size`, `GET /api/public/assets/{id}` only |

**Behaviour.**

- A screen keeps the record as it first loaded it (pinned) and sends that record's revision number and `expectedVersion` with every write, then shows the record the API returns. A reviewer therefore cannot approve content newer than what is on screen: the API answers `STALE`, the screen says so and offers "Load the current version", and nothing is overwritten.
- When a write gets no answer (network failure, 502/504), the screen re-reads the record: if the change is there it reports success, if the record is unchanged it says a retry is safe, otherwise it reports a conflict; if the API still cannot be reached it says not to repeat the action yet.
- Buttons are disabled while a request is pending. Lists and records refresh on window focus and with a Refresh button. There are no live updates.
- Loading, refreshing, empty and unavailable are separate states. An outage never shows as an empty queue and never falls back to stored records.
- Form input that the API did not accept stays on screen, server field errors appear beside their fields, and a copy is kept in the browser (`khmercanvas.unsaved-draft.v1:*`) so a reload after a failed save offers to restore it, including uploaded artwork, without redrawing. The copy is removed after a successful save. A failed artwork replacement keeps the previous artwork.
- Records left by the earlier simulation (`khmercanvas.demo-workflow.v1`) are kept untouched in the browser, never imported, and counted on `/studio`.
- The catalog and asset pages render per request with uncached API reads, so a publication or a newer published revision appears on reload without a rebuild. Fixtures render from the package without the API. The API refuses IDs starting with `dev-`; the website also gives a fixture precedence on any shared ID. Published assets show their published revision and publication evidence, never history, drafts or comments, and have no package import example.

**Verified live** on 2026-12-08 against PostgreSQL 18.6 and the API jar, with the production build of the website, in separate browser tabs for designer, reviewer, publisher and visitor (one browser profile) plus a second HTTP client: incomplete draft and reload; invalid SVG; missing fields; submission; private until published; request changes, revision 2, approval, publication; visitor search, reload, color and size, SVG and PNG downloads checked; revision 3 in progress while visitors see revision 2; a stale approval refused after a second client moved the record on; publication of the replacement switching the public page; a full horizontal-border publication and export; stale save across two tabs; API stopped during a publish and during a first save (recovered after reload); API restart on the same database; 375 px dark and desktop light layouts; keyboard order on the catalog; a fixture export.

**Verified again** on 2026-12-29 with a horizontal border in simulator mode and a production build of the website: missing details, technical approval, publication unavailable before the cultural decision, an incomplete decision refused, a cultural change request, approval of revision 2, publication, the catalog filter, the public review date and a role change in Team access. The designer's correction and its technical approval were sent through the API rather than the screens.

**Cultural claims verified** on 2026-12-29 in simulator mode with a production build of the website and test statements: a database from before the change upgraded, unfinished claims refused on submission, a change request that rejected one claim, its reason shown to the designer, revision 3 compared with revision 2, approval with one claim accepted and one disputed, and a public page that shows only the accepted claim. Revision 2's technical approval was sent through the API.

**Remaining:** the live sign-in connection; publication to npm; hosting.
