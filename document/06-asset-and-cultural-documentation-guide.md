# Kbach Khmer — Asset and cultural documentation guide

**Status** — Proposed record and review standard. The pilot motif and cultural descriptions require selection and review. The documentation lead owns records, the design lead supplies artwork provenance, and engineering implements validation.

## Required asset record

| Field | Rule |
| --- | --- |
| Stable identifier | Unique machine-readable identifier retained across revisions |
| Revision | Immutable identifier for the exact artwork and metadata reviewed |
| Khmer name and English name | Reviewed display names, with source and uncertainty where applicable |
| Category | Agreed functional category such as border or standalone ornament |
| Creator and contributors | Actual authors of the digital artwork and credited contributors |
| Source | Original creation record or traceable reference, including page or object identifier where available |
| Reuse terms | Explicit license or permission evidence, attribution requirements and restrictions |
| Artwork reference | Original file, validated SVG, checksum and preview |
| Configuration | ViewBox, editable color slots, orientation, defaults and repeat bounds |
| Cultural claims | Sourced statements about naming, context, meaning and usage, each reviewed on its own |
| Review history | Reviewer, revision, date, decision, comments and corrections |
| Publication | Catalog status and package releases containing this revision |

A draft may have incomplete documentation. Required publication fields and permission evidence must be present before approval. Keep original Khmer spelling and record searchable aliases separately. Transliteration and translation should identify who reviewed them.

## Cultural claim record

Each claim needs its own statement, source reference, scope and review decision. A claim about one documented context should retain that context when displayed. Mark disputed interpretations and record differing sources. A practical adaptation chosen by the project should identify its author and rationale.

Studio records each claim this way since 29 December 2026. A claim is marked as documented, advice or a project choice, and the cultural reviewer accepts, disputes or rejects it. Only accepted claims are public. Disputed and rejected claims stay in Studio with the reviewer's reason.

Distinguish artistic advice, historically documented use and a software constraint in the record. Turn guidance into an enforced option limit only after the team agrees what the rule means and reviewers support it. Explain the source beside the resulting constraint in developer documentation.

## Review lifecycle

Draft → submitted → changes requested or approved → published.

Submission identifies the exact artwork and metadata revision. Reviewers assess naming, attribution, visual fidelity and supported contextual claims. Changes requested returns the work to the responsible contributor. Approval records the reviewer and accepted revision. The publisher checks completeness and publishes that revision. Later changes create a new revision and preserve prior review history.

Withdrawing a catalog entry should record the reason and affected releases. Existing package versions require a documented correction notice and a subsequent release where appropriate. Maintain the audit trail.

## Pilot record worksheet

| Field | Pilot entry |
| --- | --- |
| Working identifier | pilot-border |
| Function | Horizontal repeating decorative border |
| Motif and reviewed names | Pending team selection and cultural review |
| Creator and source | Pending artwork selection |
| Permission or license | Pending evidence |
| Proposed controls | One foreground color and proportional motif size |
| Intended example | Selected YAD page, pending agreement |
| Cultural claims | Pending sourced review |
| Reviewer and decision | Pending review |

This worksheet describes the planned pilot. It becomes a completed example only after the team supplies and verifies the missing information.

## Publication checklist

Confirm required fields, source accessibility, permission evidence, accurate credit and consistent bilingual names. Match the checksum to the reviewed artwork. Ensure public text accurately reflects the review decision. Link the applicable design guidance and usage example. Retain private permission evidence securely while exposing the reuse terms needed by users.
