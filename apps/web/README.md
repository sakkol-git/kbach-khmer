# apps/web — catalog, documentation and playground (first version)

The KhmerCanvas website: a catalog, developer documentation and a customization playground,
built on the workspace `kbach-khmer` library. See the
[web client implementation record](../../document/12-web-client-implementation-record.md).

> **Pre-release.** Every asset shown is a **development fixture** (geometric test shapes), not
> Khmer artwork. The site says so on every page that shows one. There is no backend yet, so the
> catalog is a static list in `src/lib/catalog.ts`.

## Pages

| Route          | What it does                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | Project overview, a live specimen with color swatches that opens the playground in that color (`?color=rrggbb`), a code sample and status |
| `/catalog`     | Search (Khmer or English names, aliases, IDs), category and review-status filters with counts, shareable URL (`?q=&category=&review=`)    |
| `/assets/[id]` | Border in context first, then color and size, then Download SVG; PNG and size options, code, credits, review and technical details below  |
| `/docs`        | Install from a local tarball, quick start, API, errors, asset contract, framework examples, accessibility, fixtures and versions          |

Package assets are statically generated at build time (`next build`). Other `/assets/[id]`
URLs render on request so a published workflow demo icon can open; outside the demo they 404.
The development-only `/studio` screens are described under Notes.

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
    catalog/           # CatalogView (client): search, filters, URL sync
    assets/[id]/       # Asset page and Playground (client): preview, export, code tabs
    docs/              # Documentation page
  components/          # Header nav, theme toggle, border strip, cards, code blocks, tabs, ui.ts recipes
  lib/                 # Catalog data and filtering, code snippets, PNG export, theme, errors
                       # (*.test.ts files are Vitest unit tests)
```

## Commands

Run from the repository root:

```bash
pnpm dev:web
```

Builds the library and the SVG importer, then starts the dev server at http://localhost:3000.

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
- **Icon workflow demo (development only).** `pnpm dev:web`, then open
  http://localhost:3000/studio. A bar under the header labelled "Demo workflow" switches between
  Designer, Reviewer, Publisher and Visitor. Designers draft and submit icons
  (`/studio/designer`), reviewers request changes or approve (`/studio/review`), publishers
  publish (`/studio/publish`), and published demo icons then appear in `/catalog` and at
  `/assets/demo-…`. Records persist in this browser's `localStorage` only; "Delete demo records…"
  on `/studio` clears them. It is a simulation with no real sign-in: the future API must enforce
  permissions and visibility. Production builds leave it out unless built with
  `NEXT_PUBLIC_DEMO_WORKFLOW=true`. Rules live in `src/lib/workflow/model.ts`; what the API
  needs is in [document 13](../../document/13-icon-workflow-ui-and-api-handoff.md).
- **SVG import (development only).** "Import artwork" (`/studio/designer/new`) takes an SVG for an
  icon or a horizontal border, converts it in the browser with the workspace package
  `kbach-khmer-svg-import`, and previews only the converted geometry (rendered by the library's
  `renderDrawing`); uploaded markup is never inserted into the page. A failed file changes
  nothing. The original file is kept as evidence (name and SHA-256) and reviewers can download
  it. Reviewers open an exact revision at `/studio/review/{id}/{revision}`. Imported artwork can
  be approved but not published in the demo: it waits for the API's release step. Designer
  guide: [document 14](../../document/14-svg-import-designer-guide.md); samples in
  `public/samples/`.
- **Not here yet:** contributor accounts and data from `apps/api`. They need the backend.
- **Licensing** is not decided. The site states that nothing on it grants reuse rights.
