# apps/web — catalog, documentation and playground (first version)

The KhmerCanvas website: a catalog, developer documentation and a customization playground,
built on the workspace `kbach-khmer` library. See the
[web client implementation record](../../document/12-web-client-implementation-record.md).

> **Pre-release.** The site shows two kinds of content, labelled on every page. The **catalog** lists
> only assets published through the submission workflow, live from the API in
> [`apps/api`](../api/README.md). The **homepage and docs** use the package's
> **AI-drawn studies** (`src/lib/study-entries.ts`), which no Khmer specialist has reviewed. A
> published asset shows "Culturally verified" only when the API holds a recorded cultural approval
> for that revision.

## Pages

| Route          | What it does                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | One border followed from its drawing to its use, in a color the visitor chooses, then the collection, the code and the record behind the piece                      |
| `/catalog`     | Tabs and search above the pieces; beside them the view, one color for every piece, and the cultural review, which can be hidden (on small screens, under "Options") |
| `/assets/[id]` | One stage with three views (finished, drawing, in use), shareable color and size, code, SVG and PNG exports, credits and reuse terms                                |
| `/docs`        | Start, borders, icons, Khmer text and accessibility guides with examples that run on the page, and `/docs/reference`                                                |
| `/studio`      | Work that needs the signed-in person, then designer, reviewer, cultural reviewer and publisher views over the local API                                             |
| `/studio/team` | Administrator workspace for adding members, assigning roles and disabling access in the local MEAKEA simulator                                                      |

`/catalog` and `/assets/[id]` render on every request. Published assets come only from the API's
public endpoints (`/api/public/assets`, never the studio's records), so a new
publication or revision appears without a rebuild: at once
on its own page, and within two minutes in the catalog, whose list the website keeps for a minute
(`src/lib/api/public.ts`). If the API is down, both pages say so instead of showing an
empty list; an asset page can still show a study with that ID from the package.
The code on a published asset's page loads it from the API and draws it with the npm package; an
asset the package contains is imported instead.

## Stack

| Package                            | Version | Note                                                                                                              |
| ---------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------- |
| next                               | 16.5.0  | App Router, Turbopack                                                                                             |
| react / react-dom                  | 19.3.1  |                                                                                                                   |
| @fontsource-variable/\*            | 5.3.0   | Self-hosted Geist, Geist Mono and Kantumruy Pro (all SIL OFL). 5.3.1 was inside pnpm's minimum-release-age window |
| eslint-plugin-react-hooks          | 7.1.1   | Wired directly in the root `eslint.config.js`                                                                     |
| @next/eslint-plugin-next           | 16.5.0  | Wired directly; `eslint-config-next` does not yet support ESLint 10                                               |
| next-intl                          | 4.17.5  | Interface text from `messages/`, in English and Khmer                                                             |
| tailwindcss / @tailwindcss/postcss | 4.3.5   | Utility CSS through PostCSS (`postcss.config.mjs`), with postcss 8.5.34                                           |
| typescript / vitest / @types/\*    | pinned  | Same TypeScript and Vitest versions as the rest of the workspace                                                  |

Styling is Tailwind CSS v4 on the shared tokens in [`/design/tokens.css`](../../design/tokens.css),
which stay the single source of truth. A `@theme inline` block in `src/app/globals.css` exposes
each token as a utility (`bg-surface`, `text-fg`, `rounded-lg`, `shadow-sm`) and removes
Tailwind's default palette and scales, so only token-backed values exist. Light and dark themes
switch through the token variables, so no `dark:` variants are needed. Repeated patterns
(buttons, badges, cards, form fields) are class recipes in `src/components/ui.ts`.

Two rules to keep in mind: Tailwind does not let a later class override an earlier one for the
same CSS property, so variants and sizes must be mutually exclusive; and `design/tokens.css` must
stay unlayered (a unit test checks this). Prettier sorts classes with `prettier-plugin-tailwindcss`.

## Structure

```text
src/
  app/                 # Routes (layout, pages, not-found) and globals.css (Tailwind theme)
    catalog/           # Server-rendered catalog; CatalogFrame (client) writes filters to the URL
    assets/[id]/       # Asset page and Playground (client): preview, export, code tabs
    docs/              # Guides, runnable examples (lib/live-example.ts) and the reference
    studio/            # Team management, design, review and publication over the API
  components/          # Header nav, theme toggle, border strip, cards, code blocks, tabs, ui.ts recipes
  lib/                 # Package studies, catalog filters, code snippets, PNG export, theme, errors
    api/               # Typed API client, public-catalog mapping, recorded API responses for tests
    workflow/          # Workflow types and helpers, data hooks, write outcomes, unsaved-input copy
                       # (*.test.ts files are Vitest unit tests)
```

## Commands

Run from the repository root. The website needs the API for the studio and for published
assets; the homepage, docs and studies work without it.

1. Start PostgreSQL and the API as described in [apps/api/README.md](../api/README.md) (it
   listens on http://localhost:8085).
2. Start the website:

```bash
pnpm dev:web
```

Builds the library and the SVG importer, then starts the dev server at http://localhost:3000.
The API allows only this origin (CORS), so use port 3000.

### Studio sign-in

Use the [API setup guide](../api/README.md) to select the local backend mode. The browser reads
`GET /api/studio/session` on Studio entry, on focus, after access changes and on sign-in or
sign-out. No MEAKEA credentials belong in Next.js. Use `localhost` consistently on both ports
to keep the API session cookie same-site.

| API mode    | Studio behavior                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| `disabled`  | Studio is unavailable. Public pages remain accessible.                                                                    |
| `simulator` | Choose a local test identity. Spring Boot exchanges the one-use launch code and applies the current member's permissions. |
| `demo`      | The same test accounts on a public test server, after a shared access code.                                               |
| `local`     | Original local workflow without sign-in. All workflow actions are available as `local-dev`.                               |

Only run `simulator` and `local` on your own machine. A demo website is built with
`NEXT_PUBLIC_KHMERCANVAS_DEMO=true`; see [Run a demo server](../api/README.md#8-run-a-demo-server). In simulator mode anyone with access
to the local test setup can choose an administrator identity. The real MEAKEA service is
disconnected. Never use real identity data in the simulator.

Only Studio requests include the API's session cookie. The web client keeps the CSRF token in
memory and includes it on protected writes. An access denial triggers a session check without
replaying the write. A sign-out or account switch clears the previous workspace from the view.
Use separate browser profiles to test multiple concurrent sessions. Tabs in the same profile
share one session. Spring Boot checks all permissions independently of which actions the page shows.

### Configuration

| Variable                          | Default                 | Used by                                                      |
| --------------------------------- | ----------------------- | ------------------------------------------------------------ |
| `NEXT_PUBLIC_KHMERCANVAS_API_URL` | `http://localhost:8085` | Studio (in the browser) and catalog and asset pages (server) |

Set it in `apps/web/.env.local` (see `.env.example`). It is inlined at build time, so rebuild
after changing it.

```bash
pnpm --filter web build
```

Builds the library and the SVG importer (JavaScript and declarations) before building the
website, including on a fresh checkout without their `dist` folders.

```bash
pnpm --filter web start
```

`pnpm --filter web test` runs the unit tests. `pnpm --filter web typecheck` generates route
types and type-checks. The root `pnpm check` includes all of them.

Next.js collects anonymous telemetry by default. To opt out locally, run
`pnpm --filter web exec next telemetry disable` or set `NEXT_TELEMETRY_DISABLED=1`. CI sets it.

## Vercel

Use `apps/web` as the project root and `pnpm run build` as the build command. Include files
outside the root directory so the build can access `packages/kbach-khmer` and `design`.
The web build generates the library's exported `dist` files before running Next.js; these
generated files are not committed.

## Notes

- **Language.** Production is English. Set `NEXT_PUBLIC_KHMERCANVAS_KHMER_UI=true` and restart or
  rebuild to show the English/Khmer switch in the header. The choice is saved in the
  `KHMERCANVAS_LOCALE` cookie; without one, the browser's language decides. While the setting is on,
  every page renders on each request. The whole website has Khmer drafts, but no fluent speaker has
  reviewed them, so keep it off in production.
- **Interface text.** New text goes in `messages/en/`, with a Khmer draft in `messages/km/`. Missing
  Khmer shows in English. Tests check the messages, every place that uses them, and new hard-coded
  text (`src/i18n/*.test.ts`). Artwork metadata and the brand are never translated. See the
  [contributor rules](../../CONTRIBUTING.md#interface-text), the
  [plan](../../document/I18N_MASTER_PLAN.md) and the
  [test record](../../document/18-khmer-interface-test-record.md).
- **Theme.** Light or dark. The site follows the system until the visitor uses the header button,
  which shows the theme it switches to. The choice is stored in `localStorage` (`kbach-theme`) and
  applied before first paint by a small inline script.
- **PNG export** runs in the browser through a canvas and is limited to 4096 px per side. SVG
  export uses the library and allows up to 8192 px.
- **Studio.** At http://localhost:3000/studio, designers upload SVGs, save drafts and submit
  revisions under `/studio/designer`. Reviewers inspect other people's submissions at
  `/studio/review/{id}/{revision}` and request changes or approve. Cultural reviewers
  record a decision, also on each cultural claim, at `/studio/cultural-review`. Publishers release revisions with both approvals
  at `/studio/publish`. An administrator uses `/studio/team` to add
  a member by UUID and change other members' roles or status. The simulator account labels
  are examples. The roles shown under **Assigned access** determine which views are available.
- **Server authority.** Applications, revisions, history, source files and publications live in
  the API. Every write sends the revision number and `expectedVersion` of the record on screen;
  a conflict is shown with a "Load the current version" choice and never overwrites anything.
  When a write gets no answer, the screen re-reads the record before suggesting a retry.
  Screens refresh on window focus and with a Refresh button (no live updates).
- **Draft recovery.** Unsaved inputs use `khmercanvas.unsaved-draft.v1:*`. In simulator mode
  the browser keeps them in tab-scoped session storage by member ID, including during sign-out. Original local mode
  continues to use local storage. Successful saves remove the recovery copy. Old demo
  records (`khmercanvas.demo-workflow.v1`) stay untouched and are never imported.
- **SVG import.** The browser checks and previews the file with `kbach-khmer-svg-import`, uploads
  the original bytes to `POST /api/sources`, and asks the API to convert them; only the API's
  artwork is saved, and any disagreement with the preview is shown. Uploaded markup is never
  inserted into the page. A failed replacement keeps the previous artwork. Designer guide:
  [document 14](../../document/14-svg-import-designer-guide.md); samples in `public/samples/`.
- **Package exports.** An asset page shows import code only when the package contains exactly the
  published revision, according to `kbach-khmer/release-manifest.json`. Otherwise it names the
  revision the package has, or says that there is none. Rebuild the site after a package release.
- **Licensing.** The library uses the MIT License. Artwork terms are shown on each asset, and the site
  states that it grants no other reuse rights.

## Interaction and design guide

- The look (text roles, spacing, controls, corners, color, motion, empty states) is described once,
  in [`design/README.md`](../../design/README.md). `pnpm design:values` fails on hand-typed values.
- The brand mark is original geometry with no claim of cultural authenticity.
- Catalog artwork is drawn in the page's ink, so entries are told apart by form. Borders span the
  page; icons share rows. Keep sample identification, cultural review, publication and reuse terms
  separate.
- The editor keeps the last valid preview visible while someone types. Invalid color or
  motif size blocks code, link and file actions. The address retains search filters for the
  breadcrumb. **Copy link** includes only the asset path, color and size. File dimensions,
  format and preview background stay local. The YAD events header is a layout prototype.
- A draft moves through Artwork, Details and Review. Designers can save early with a valid
  ID. Submission sends the exact revision for technical and visual review. The reviewer
  checklist is an aid and is never recorded as a cultural decision. That decision is a separate
  record with a reviewer, date and evidence. Publishing requires it and follows an
  explicit inspection of the revision and credit.
- Use `pnpm check` to run the workspace checks. For browser acceptance, run the web and API
  locally against an isolated database and follow the tasks below.

### Acceptance checks

1. On a 390 × 844 screen, confirm a catalog preview and name are visible before scrolling.
   Filter to icons, find a bilingual test entry, inspect its quick preview and open the
   editor. Return through the breadcrumb and check the query and category.
2. Pick a color on the homepage and open the border editor. Change the motif width, reload,
   compare the code to the preview and check SVG and PNG output. Enter an invalid color and
   confirm the preview remains visible and stale output cannot be downloaded or copied.
3. Try the border at 360, 768 and 1440 pixels. Compare the seams and artwork proportions with the
   vanilla and Vue examples. Confirm the page itself has no horizontal scroll at 320 pixels.
4. Upload the sample icon. Check all missing fields in one summary, then save, submit,
   request a correction, change the color and resubmit. Compare revisions, approve and
   check the catalog before and after publication. Earlier reviews must remain visible.
5. Check both themes, keyboard navigation, zoom and reduced motion. Stop the API temporarily
   to verify retry messages and sample browsing. Repeat on real mobile browsers and with
   screen readers before claiming accessibility conformance.
6. In simulator mode, sign in as the unassigned guest before granting access. Confirm no
   private data is visible. Sign in as the administrator, grant the guest designer access,
   then sign in as the guest and verify that only their own drafts appear. Disable their
   membership in another browser profile and check access again. Use a signed-out window to
   confirm that catalog, customization, downloads and documentation need no account.
