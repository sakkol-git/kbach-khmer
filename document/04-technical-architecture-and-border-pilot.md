# Kbach Khmer — Technical architecture and first border pilot

**Status** — Proposed implementation direction for team discussion. This document develops the agreed library-first direction and follows the [release scope](02-first-release-scope-and-success-criteria.md) and [team plan](03-team-work-plan-and-milestones.md). Technology versions and hosting choices will be pinned when implementation begins.

**Backend decision, 2026-12-07** — The backend uses Spring Boot (Java 21) instead of the previously proposed NestJS (TypeScript). Pinned versions and commands are in its [README](../apps/api/README.md).

**Status, 2026-12-29** — `apps/api` implements submission, revision, technical review, cultural review and publication for icons, horizontal borders, repeating patterns and loaders, with PostgreSQL persistence (Flyway migrations V1–V9), original SVG files stored in PostgreSQL by SHA-256, and a public catalog that serves only published revisions. It reuses `packages/svg-import` and the library's validator and renderer through a bounded Node.js process, which settles the open question below of how the Java backend stays consistent with the asset contract. Published imports use the library's `catalog-publication` provenance with `review.status = "not-reviewed"`; they are not package releases. Publication requires a recorded cultural approval, which is sent beside the asset definition. Each cultural claim has its own source, scope and decision, and only accepted claims are public. [Document 15](15-studio-meakea-pilot.md) describes the local MEAKEA simulator, Studio sessions and server-enforced roles. The public catalog remains anonymous. `pnpm release:assets` copies culturally approved publications into the package and writes a release manifest; no artwork has been released yet. The live provider connection, publication to npm and object storage remain future work.

## Architecture goal

The central product is a framework-independent JavaScript library that helps frontend developers apply reviewed Khmer ornament and documented design principles to interfaces. The catalog, customization playground and asset-management backend support its development and use.

The website and installed library use the same customization engine. For an identical asset revision and configuration, they should generate equivalent SVG and CSS. Released packages contain the approved assets they need, allowing applications to render without a connection to the catalog backend.

## Proposed technology stack

| Part | Proposed technology | Responsibility and reason |
| --- | --- | --- |
| Core library | TypeScript, compiled JavaScript ES modules and type declarations | Provide documented functions and separately importable asset definitions across frontend frameworks. |
| Library build | Vite library mode, with a declaration-generation step | Build the package and verify its actual distributable contents in consumer projects. Vite library mode supplies the JavaScript build. |
| Customization engine | TypeScript module inside the library | Validate options and generate SVG and CSS using shared, deterministic logic. Keep browser DOM dependencies outside this module. |
| Website | Next.js with TypeScript | Build public catalog and documentation pages, interactive previews and team administration screens. |
| Backend | Spring Boot with Java 21, REST API | Own asset persistence, authorization, review transitions and publication. Organize one backend into focused modules for assets, reviews, team access and releases. |
| Database | PostgreSQL | Store related catalog records, revisions, review decisions and release membership. Use validated JSONB for asset customization configuration where its structure varies by asset type. |
| Artwork storage | S3-compatible object storage | Hold original files, validated SVGs and preview images. Store file keys and checksums in PostgreSQL. Select a provider against the deployment budget. |
| PNG export | Browser canvas in the playground | Convert generated SVG into a PNG at explicit pixel dimensions. Keep this browser-specific operation outside the core renderer. |
| Development workspace | One repository with workspace packages | Develop the library, website and API together while preserving their responsibility boundaries. |
| Verification | Library unit tests and browser integration checks | Exercise invalid options, SVG/CSS output, cross-framework consumers, exports and the backend publishing flow. Select the test runners during setup. |

The website can use React through Next.js while the library remains usable from plain JavaScript, Vue and other frameworks. Framework-specific adapters remain a future option under the release scope.

## How the parts work together

```mermaid
flowchart TD
    Admin[Team administration] --> API[Backend API]
    API --> DB[PostgreSQL metadata and review records]
    API --> Files[Artwork object storage]
    API --> Catalog[Catalog and documentation]
    Files --> Catalog
    Catalog --> Playground[Customization playground]
    Playground --> Engine[Shared customization engine]
    Library[JavaScript library] --> Engine
    API --> Snapshot[Approved release snapshot]
    Files --> Snapshot
    Snapshot --> Library
    Library --> Consumers[Plain HTML and framework applications]
```

### Developer workflow

A developer installs a versioned package, imports an approved asset definition and passes customization options to a public library function. The function validates those options and returns SVG or CSS values. The consuming application decides where to render them. Module imports and rendering must work without browser globals so consumers can also generate output during server rendering.

The following API illustrates the intended experience. Function names, asset identifiers and return fields will be settled during the pilot.

```javascript
import { renderBorder } from "kbach-khmer";
import { pilotBorder } from "kbach-khmer/assets/pilot-border";

const border = renderBorder(pilotBorder, {
  color: "#8B5E34",
  motifSize: 48,
});

element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat;
element.style.backgroundSize = border.backgroundSize;
```

The pilot should use a small, explicit API. Unknown identifiers and unsupported values produce clear errors. Asset identifiers stay stable across revisions. Package exports let consumers import only the artwork they use.

### Customization workflow

The website retrieves an approved asset revision and its available settings from the API. The playground invokes the shared engine locally as the visitor changes settings. It displays the preview, generated JavaScript configuration and export controls.

Each asset definition identifies its SVG viewBox, editable color slots, intended orientation, default dimensions and supported repetition. A border includes repeat bounds that the artist has checked for seamless tiling. Scaling preserves the original aspect ratio. Any adjustable spacing must respect the asset's supported limits.

The engine generates SVG and CSS from these definitions. A standalone SVG export includes the selected dimensions and repetition. PNG export rasterizes that output at the requested pixel dimensions. Bound export dimensions to avoid excessive memory use and show actionable errors if export fails.

Reviewed guidance accompanies the asset. It can explain motif context, composition, proportions and customary use. Enforce a constraint in code only when the team has a documented, reviewable rule for it. Contextual advice and uncertain interpretations remain explicit in the documentation.

### Asset administration and publication (future work)

Submission, review and publication are not implemented.

1. An authorized team member uploads artwork and creates a draft revision with bilingual metadata, creator, source and reuse terms.
2. The backend validates the file and required fields. SVG validation rejects scripts, event handlers and unwanted external references before the website previews uploaded artwork. Optimization must preserve the reviewed appearance and editable color slots.
3. Reviewers record visual and cultural feedback against that specific revision. Corrections create a revision requiring review again.
4. An authorized publisher makes an approved revision available in the public catalog. Public endpoints expose published revisions. The backend enforces permissions for all writes and review transitions.
5. A release command selects approved revisions and produces a manifest containing revision identifiers, file checksums and the engine version. It generates the package asset exports and documentation metadata from that snapshot.
6. After package and consumer checks pass, the team publishes the versioned package. Record publication status and artifact identity so a retry can reconcile a partial release without modifying an existing published version.

Keep asset publication and package publication explicit. A new catalog revision becomes available to installed applications when they adopt a package release containing it. Catalog entries identify their available package versions.

Store file uploads under unique keys, validate them, then commit the database references. Use database transactions for related record changes and revision checks to detect concurrent edits. If a step fails, keep the previous published revision available and track any unreferenced upload for cleanup. Include database and file-storage backup and restore in deployment planning.

## Data ownership

| Record | Contents |
| --- | --- |
| Asset | Stable identifier, category and current published revision reference |
| Asset revision | Bilingual names and descriptions, SVG file reference, checksum, configuration, credits and status |
| Source and reuse record | Origin, permission or license evidence and attribution requirements |
| Review | Revision reviewed, reviewer, decision, comments and timestamp |
| Design guidance | Sourced or reviewed principles, usage constraints and relevant examples |
| Team user and permissions | Who can upload, review and publish |
| Package release | Package version, engine version, selected revisions, manifest and publication status |

Normal database columns represent identities, relationships and lifecycle state. JSON configuration uses a versioned schema validated by the backend and engine. File contents live in object storage. Original uploads and validated release assets have distinct references.

## Workspace structure

```text
apps/
  web/                    # Public catalog, playground and administration
  api/                    # Asset management, reviews and publishing
packages/
  kbach-khmer/
    src/
      engine/             # Option validation and SVG/CSS generation
      assets/             # Generated assets from approved release snapshots
      index.ts            # Public API
examples/
  vanilla/                # Plain JavaScript integration
  vue/                    # Proposed second-framework integration
```

The backend is authoritative for catalog business rules and authorization. The website calls its API for administrative operations. The Java backend cannot import the library's TypeScript types and validation; it runs the built packages in Node.js instead (`apps/api/node/svg-bridge.mjs`) to convert uploads and to validate and render every asset definition it publishes. Extract another package only when it clarifies an actual dependency.

## First border pilot

Build one horizontal repeating border for a selected YAD page. Start with one editable foreground color and a motif-size setting that preserves proportions. The team must choose the actual motif, Khmer name, source and page with the relevant reviewers. The label `pilot-border` is a temporary implementation identifier.

| Step | Owner | Deliverable |
| --- | --- | --- |
| Choose and document | Kbach documentation lead, with design lead | Agreed border, bilingual record, reuse evidence, intended use and reviewer |
| Draw the repeat unit | Design lead | SVG with a consistent viewBox, named color slot and verified repeat boundaries |
| Build the engine and API | Engineering lead | Rendering function, validated options, SVG/CSS output and documented example |
| Add management and review | Engineering and documentation leads | Authenticated upload, persistent draft, review decision and public publication |
| Build the playground | Engineering and design leads | Color and scale controls, preview, code example, SVG/PNG downloads and CSS copying |
| Create a package snapshot | Engineering lead | Installable pilot package with approved artwork, metadata and manifest |
| Integrate and evaluate | Whole team | YAD page prototype, plain JavaScript and Vue checks, reviewer feedback and effort log |

### Pilot acceptance checks

- The uploaded draft persists after a backend restart, stays out of public results, and becomes public only after the required approval and publishing action. Unauthorized writes fail.
- Missing documentation, invalid SVG, unknown asset identifiers and invalid customization values produce clear errors.
- The playground and installed package generate equivalent output for the same revision and settings.
- At 360 and 1280 pixel page widths, the border preserves its proportions, repeats without unintended gaps and creates no horizontal page overflow. Review fractional scaling and container widths that end partway through a motif.
- Exported SVG and PNG files open independently with the requested colors and dimensions. Copied CSS reproduces the preview in the plain HTML example.
- The same package works in the plain JavaScript and Vue examples, and renders bundled assets while the catalog backend is unavailable. Both consumer builds pass.
- Updating the backend asset creates a new revision while the existing installed package continues producing its original output.
- Reviewers can use the playground controls with a keyboard, identify their labels and see focus. Decorative borders stay outside the reading order and preserve the usability of nearby content.
- The cultural reviewer records a decision on the motif, terminology and proposed usage. Record unresolved questions before expanding the collection.
- Keep the package version, screenshots, exports, checks and hours spent by each team member. Use this evidence to re-estimate the collection size and schedule.

The pilot establishes the complete path from artwork to an installed developer library. Broader categories, additional color slots and more complex compositions follow the evidence from this first implementation.

## Technology references

- Vite library mode and production builds — https://vite.dev/guide/build.html#library-mode
- Next.js App Router — https://nextjs.org/docs/app
- Spring Boot reference documentation — https://docs.spring.io/spring-boot/
- PostgreSQL JSON types — https://www.postgresql.org/docs/current/datatype-json.html

These references informed the proposed stack in the architecture discussion. Confirm supported versions and pin dependencies during project setup.
