# apps/web — catalog, documentation and playground (first version)

The KhmerCanvas website: a catalog, developer documentation and a customization playground,
built on the workspace `kbach-khmer` library. See the
[web client implementation record](../../document/12-web-client-implementation-record.md).

> **Pre-release.** The catalog shows two kinds of content, labelled on every card and page:
> **development fixtures** (geometric test shapes shipped with the package, listed in
> `src/lib/catalog.ts`) and assets **published through the submission workflow** by the local
> API in [`apps/api`](../api/README.md). Neither is culturally reviewed Khmer artwork.

## Pages

| Route          | What it does                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | Project overview, a live specimen with color swatches that opens the playground in that color (`?color=rrggbb`), a code sample and status |
| `/catalog`     | Search, category and review-status filters with counts, shareable URL (`?q=&category=&review=&page=`); published assets then fixtures     |
| `/assets/[id]` | Border in context first, then color and size, then Download SVG; PNG and size options, code, credits, review and technical details below  |
| `/docs`        | Install from a local tarball, quick start, API, errors, asset contract, framework examples, accessibility, fixtures and versions          |
| `/studio`      | Submission workflow: designer, reviewer and publisher views over the API (no sign-in; see below)                                          |

`/catalog` and `/assets/[id]` render on every request. Fixtures come from the package without an
API call; published assets come only from the API's public endpoints (`/api/public/assets`,
never the studio's records), fetched with `cache: "no-store"`, so a new publication or revision
appears on reload without a rebuild. A fixture ID always means the fixture; the API refuses IDs
starting with `dev-`. If the API is down, both pages say so instead of showing an empty list.

## Stack

| Package                            | Version | Note                                                                                                              |
| ---------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------- |
| next                               | 16.5.0  | App Router, Turbopack                                                                                             |
| react / react-dom                  | 19.3.1  |                                                                                                                   |
| @fontsource-variable/\*            | 5.3.0   | Self-hosted Geist, Geist Mono and Kantumruy Pro (all SIL OFL). 5.3.1 was inside pnpm's minimum-release-age window |
| eslint-plugin-react-hooks          | 7.1.1   | Wired directly in the root `eslint.config.js`                                                                     |
| @next/eslint-plugin-next           | 16.5.0  | Wired directly; `eslint-config-next` does not yet support ESLint 10                                               |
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
    catalog/           # Server-rendered catalog; CatalogControls (client) writes filters to the URL
    assets/[id]/       # Asset page and Playground (client): preview, export, code tabs
    docs/              # Documentation page
    studio/            # Designer, review and publish screens (client) over the API
  components/          # Header nav, theme toggle, border strip, cards, code blocks, tabs, ui.ts recipes
  lib/                 # Catalog data and filtering, code snippets, PNG export, theme, errors
    api/               # Typed API client, public-catalog mapping, recorded API responses for tests
    workflow/          # Workflow types and helpers, data hooks, write outcomes, unsaved-input copy
                       # (*.test.ts files are Vitest unit tests)
```

## Commands

Run from the repository root. The website needs the API for the studio and for published
assets; fixtures, docs and the playground work without it.

1. Start PostgreSQL and the API as described in [apps/api/README.md](../api/README.md) (it
   listens on http://localhost:8085).
2. Start the website:

```bash
pnpm dev:web
```

Builds the library and the SVG importer, then starts the dev server at http://localhost:3000.
The API allows only this origin (CORS), so use port 3000.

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

- **Language.** The interface chrome is English. Asset names are bilingual fields; a Khmer name
  shows as "not assigned" until a reviewed name exists. A Khmer interface locale waits for
  reviewed translations. The header has no Khmer-script wordmark, because none has been
  reviewed for the name KhmerCanvas.
- **Theme.** System, light and dark. The choice is stored in `localStorage` (`kbach-theme`) and
  applied before first paint by a small inline script.
- **PNG export** runs in the browser through a canvas and is limited to 4096 px per side. SVG
  export uses the library and allows up to 8192 px.
- **Studio (local development, no sign-in).** http://localhost:3000/studio. The designer view
  (`/studio/designer`) imports SVGs, saves drafts and submits revisions; the reviewer view
  (`/studio/review`, exact revisions at `/studio/review/{id}/{revision}`) requests changes or
  approves; the publisher view (`/studio/publish`) publishes. These views are workflow steps, not
  logins or permissions: anyone who can reach the website and the API can perform every
  operation, and the API records each change as `local-dev`. Do not expose either beyond your
  machine. It is included in production builds of this local setup.
- **Server authority.** Applications, revisions, history, source files and publications live in
  the API. Every write sends the revision number and `expectedVersion` of the record on screen;
  a conflict is shown with a "Load the current version" choice and never overwrites anything.
  When a write gets no answer, the screen re-reads the record before suggesting a retry.
  Screens refresh on window focus and with a Refresh button (no live updates).
- **Browser storage.** Only the theme and, after a failed save, a copy of the unsaved form input
  (`khmercanvas.unsaved-draft.v1:*`, offered for restore and removed once the API accepts a save)
  are kept in the browser. Records from the earlier browser-only simulation
  (`khmercanvas.demo-workflow.v1`) are left untouched, never imported, and mentioned on `/studio`.
- **SVG import.** The browser checks and previews the file with `kbach-khmer-svg-import`, uploads
  the original bytes to `POST /api/sources`, and asks the API to convert them; only the API's
  artwork is saved, and any disagreement with the preview is shown. Uploaded markup is never
  inserted into the page. A failed replacement keeps the previous artwork. Designer guide:
  [document 14](../../document/14-svg-import-designer-guide.md); samples in `public/samples/`.
- **Package exports.** API-published assets have no package export, so their pages show no
  import example; SVG, PNG, CSS and the HTML example use the published geometry.
- **Not here yet:** sign-in, accounts and real role permissions (they need the API first).
- **Licensing** is not decided. The site states that nothing on it grants reuse rights.
