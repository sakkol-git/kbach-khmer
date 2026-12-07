# 13. Icon workflow UI and API handoff

Status: web UI implemented as a **local simulation**; the Spring Boot API is not built yet.

This document describes what the website's icon submission, review and publication screens need from the future API. The browser-only demonstration in `apps/web` implements the same rules, so the API can be checked against it.

## What exists now

| Part | Where | Notes |
| --- | --- | --- |
| Rules (one place) | `apps/web/src/lib/workflow/model.ts` | Pure functions: every status change, permission and visibility rule. |
| Rule tests | `apps/web/src/lib/workflow/model.test.ts` | Revision transitions, stale actions, duplicate publication, public visibility. |
| Browser store | `apps/web/src/lib/workflow/store.ts` | Named operations over `localStorage`. Replace these bodies with HTTP calls. |
| Public mapping | `apps/web/src/lib/workflow/public.ts` | Turns the published revision (only) into a catalog entry. |
| Screens | `apps/web/src/app/studio/**` | Designer, reviewer and publisher screens; overview at `/studio`. |
| Public pages | `/catalog`, `/assets/[id]` | Published demo icons join the package fixtures. |

The demonstration is enabled in `next dev` and disabled in a production build (`apps/web/src/lib/workflow/flag.ts`), unless the build sets `NEXT_PUBLIC_DEMO_WORKFLOW=true`. With it disabled, `/studio` returns 404, no role switcher is rendered, and `/assets/demo-…` returns 404.

**Nothing in the simulation is security.** Roles come from a switcher, records live in one browser, and visibility is enforced by the same browser that holds the drafts. The API must enforce authentication, permissions and public visibility on the server.

## Statuses

One asset has many revisions. Only the latest revision is the working one.

| Revision status | Meaning | Who acts next | Public? |
| --- | --- | --- | --- |
| `draft` | Editable, may be incomplete. | Designer | No |
| `submitted` | Read-only, waiting for review. | Reviewer | No |
| `changes-requested` | Read-only, with the reviewer's reason. | Designer | No |
| `approved` | Read-only, waiting for publication. | Publisher | No |
| `published` | The revision visitors see. | — | Yes |
| `superseded` | Was published; replaced by a later one. | — | No |

The asset also records `publishedRevision` (number or `null`). Visitors always get that revision, even while a later revision is a draft, submitted or approved.

**Workflow approval is not cultural review.** The library's `review.status` records cultural review of Khmer artwork and stays `"not-reviewed"` for demonstration content, with `provenance.kind = "development-fixture"`. The library itself rejects any other combination for fixtures. A real release path (`release-snapshot` provenance, `review.status = "approved"`) needs a separate, recorded cultural review and is out of scope here.

## Operations

Every write names the exact record the screen showed: `assetId`, `revision` (number) and `expectedVersion` (the asset's `version` when the screen loaded it). The server must reject the write if either differs (see *Conflicts*). The UI already sends both.

| Operation | Role | From → to | Request body | Notes |
| --- | --- | --- | --- | --- |
| `createDraft` | designer | — → r1 `draft` | `{ id, fields }` | `id` unique, kebab-case. Incomplete `fields` allowed. |
| `saveDraft` | designer | `draft` → `draft` | `{ revision, expectedVersion, fields }` | Incomplete fields allowed. |
| `submitRevision` | designer | `draft` → `submitted` | `{ revision, expectedVersion, fields }` | Validates required fields and geometry; saves nothing if invalid. |
| `requestChanges` | reviewer | `submitted` → `changes-requested` | `{ revision, expectedVersion, reason }` | `reason` required (UI minimum 10 characters). |
| `approveRevision` | reviewer | `submitted` → `approved` | `{ revision, expectedVersion, note? }` | Stays private. |
| `startRevision` | designer | `changes-requested` or `published` → new `draft` | `{ revision, expectedVersion }` | Copies the latest fields into revision n+1. Earlier revisions and comments are kept. |
| `publishRevision` | publisher | `approved` → `published` | `{ revision, expectedVersion }` | Previous published revision becomes `superseded`. Must be idempotent-safe: a repeat must not create a second entry. |

Suggested routes (adjust to your conventions):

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
GET    /api/public/icons                           published revisions only
GET    /api/public/icons/{id}                      published revision only, else 404
```

`expectedVersion` can travel as an `If-Match` header with an ETag instead of a body field.

### Payload fields

`fields` (all strings; empty allowed in a draft):

| Field | Required to submit | Notes |
| --- | --- | --- |
| `nameEn` | yes | Display name. |
| `nameKm` | no | Entered by a person; never machine-translated. Store NFC-normalized. |
| `purpose` | yes | `"functional"` or `"decorative"`. |
| `summary` | no | Short description. |
| `creator` | yes | Shown as the public credit. |
| `source` | yes | Source drawing, or "Original drawing". |
| `reuseTerms` | yes | Free text, e.g. "Not decided". No license is implied. |
| `color` | yes | `#rrggbb`. |
| `geometry` | yes | JSON array of `rect`, `polygon`, `circle` shapes on a 24 × 24 grid, valid under `validateIconAsset`. |

Text fields: at most 500 characters. The server should run the same validation as `submissionErrors` in `model.ts` (and the library's `validateIconAsset` for geometry).

Record returned to staff screens (`WorkflowAsset`): `id`, `createdBy {role, name}`, `createdAt`, `version`, `publishedRevision`, `revisions[] {number, status, fields, createdAt, updatedAt, submittedAt?, decidedAt?, publishedAt?}`, `history[] {kind, revision, at, by {role, name}, comment?}`.

Public record: only the published revision's `fields`, its number, and the derived icon definition. Never return later revisions, comments or reviewer names to visitors.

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
