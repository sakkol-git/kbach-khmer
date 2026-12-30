# KhmerCanvas

KhmerCanvas is the umbrella name for this project's Khmer design assets and tools (see the
naming decision in [document 10](document/10-thesis-outline-and-evidence-log.md)). Its first
collection is **Kbach Khmer**, described below. The `kbach-khmer` package and its import paths
keep that collection name.

Kbach Khmer is a framework-independent JavaScript library that helps frontend developers use
reviewed Khmer ornament and documented design principles in digital interfaces. The library is
the core product. A website provides discovery, documentation and customization. A future
backend will manage artwork, metadata, review and publication.

> **Current stage: first web client on the engineering foundation.** The library renders
> horizontal borders, repeating patterns and icons from validated asset definitions, and the website in `apps/web`
> offers a catalog, playground and documentation. The package's only artwork is 129
> **AI-drawn studies** of named Khmer ornaments. **No Khmer artist or specialist has reviewed
> them.** Reviewed Khmer artwork in the package is still to come. See the
> [foundation implementation record](document/11-foundation-implementation-record.md) and the
> [web client implementation record](document/12-web-client-implementation-record.md).

## Repository structure

```text
apps/
  web/                  # Website: catalog, playground and docs (Next.js)
  api/                  # Submission workflow and public catalog API (Spring Boot, local Studio simulator)
packages/
  kbach-khmer/          # The library (TypeScript → ESM + declarations)
    src/
      engine/           # Asset contract, validation, SVG/CSS generation
      assets/           # Reserved for approved, reviewed release assets (empty)
      studies/          # AI-drawn studies, not reviewed
      loaders/          # AI-drawn loading animations, not reviewed
      index.ts          # Public API
    test/               # Vitest tests; fixtures/ holds plain test shapes (NOT Khmer artwork)
examples/
  vanilla/              # Plain HTML + JavaScript consumer (Vite)
  vue/                  # Minimal Vue 3 consumer (Vite)
design/
  tokens.css            # Design tokens used by the website
  check-contrast.mjs    # WCAG contrast check for the tokens
scripts/
  verify-package.mjs    # Packs the library and tests it in an isolated consumer
document/               # Planning and thesis documents
```

Library API and output contract: [packages/kbach-khmer/README.md](packages/kbach-khmer/README.md).

## Prerequisites

| Tool    | Version                                             |
| ------- | --------------------------------------------------- |
| Node.js | 26.x (Active LTS since 2026-10-28; see `.nvmrc`)    |
| pnpm    | 12.25.1 (pinned in `package.json` `packageManager`) |
| OS      | macOS, Linux or Windows. CI runs on Ubuntu          |

The library package itself declares `node >= 22.12.0`. CI also renders from the packed tarball
on Node.js 22 and 24.

Selected tool versions (checked against the npm registry and the Node.js release schedule on
2026-12-03):

| Package                      | Version          | Note                                                                                       |
| ---------------------------- | ---------------- | ------------------------------------------------------------------------------------------ |
| typescript                   | 6.0.3            | TypeScript 7 is current, but typescript-eslint 8.74 supports only `typescript < 6.1`       |
| vite                         | 8.4.1            | Library mode for JavaScript output; Node `^20.19 \|\| >=22.12`                             |
| vitest                       | 5.1.2            | Node `^22.12 \|\| ^24 \|\| >=26`                                                           |
| eslint / @eslint/js          | 10.16.0 / 10.0.1 | Flat config                                                                                |
| typescript-eslint            | 8.74.0           |                                                                                            |
| prettier                     | 3.10.1           | 3.10.2 was published on the day of setup, inside pnpm's default minimum-release-age window |
| vue                          | 3.5.46           | Example only. 3.5.47 was also inside the minimum-release-age window                        |
| @vitejs/plugin-vue / vue-tsc | 6.1.1 / 3.3.14   | Example only                                                                               |
| next / react                 | 16.5.0 / 19.3.1  | Website only. See [apps/web/README.md](apps/web/README.md) for its full dependency list    |
| tailwindcss                  | 4.3.5            | Website only. Reads the shared design tokens; see [apps/web/README.md](apps/web/README.md) |

## Setup

```bash
pnpm install --frozen-lockfile
```

## Commands

| Command                | What it does                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`             | Builds the library, then runs library watch build and both example dev servers                                   |
| `pnpm dev:vanilla`     | Builds the library and starts the plain JavaScript example (http://localhost:5173)                               |
| `pnpm dev:vue`         | Builds the library and starts the Vue example (http://localhost:5174)                                            |
| `pnpm dev:web`         | Builds the library and starts the website dev server (http://localhost:3000)                                     |
| `pnpm build`           | Builds the library (JS + declarations), then both examples and the website                                       |
| `pnpm typecheck`       | Builds the library, then type-checks library, tests, both examples and the website                               |
| `pnpm lint`            | ESLint                                                                                                           |
| `pnpm format`          | Prettier (write)                                                                                                 |
| `pnpm format:check`    | Prettier (check only)                                                                                            |
| `pnpm test`            | Library and website unit tests (Vitest, Node.js environment)                                                     |
| `pnpm design:contrast` | Checks WCAG contrast of the design tokens in both themes                                                         |
| `pnpm design:values`   | Fails when the website uses a size, corner, spacing or color that is not a design token                          |
| `pnpm verify:package`  | Packs the library, inspects the tarball, installs it outside the workspace and checks runtime, exports and types |
| `pnpm verify:release`  | Rehearses an artwork release in a temporary folder and renders it with the catalog stopped                       |
| `pnpm check`           | All of the above checks in CI order                                                                              |

The examples consume `kbach-khmer` through its package `exports` (the built `dist/`), not its
source, so the library is built before they run. To preview the production builds:

```bash
pnpm build
```

```bash
pnpm --filter example-vanilla preview
```

```bash
pnpm --filter example-vue preview
```

Next.js, used by the website, collects anonymous telemetry by default. Set
`NEXT_TELEMETRY_DISABLED=1` or see [apps/web/README.md](apps/web/README.md) to opt out. CI sets it.

## Backend development

The API in `apps/api` uses Java 21, Spring Boot and PostgreSQL, separately from the pnpm
workspace. See [apps/api/README.md](apps/api/README.md) to start the database and the
application.

To run the Studio pilot locally, follow these steps.

1. Start PostgreSQL and the API in simulator mode (`apps/api/README.md`, steps 1–4). It listens on
   http://localhost:8085.
2. Run `pnpm dev:web` and open http://localhost:3000/studio (designer, reviewer and publisher
   views) and http://localhost:3000/catalog (published assets only).

The public catalog, customization, exports and JavaScript package work without signing in.
Studio is closed by default. The [local MEAKEA pilot](document/15-studio-meakea-pilot.md)
uses fictional identities, with membership and role checks in Spring Boot. Keep it on loopback.
Anyone with access to the simulator can select its administrator. No live MEAKEA service is connected.

## Status and open decisions

- **Artwork and cultural review.** No approved Khmer artwork exists in the repository yet.
  [`artwork/studies`](artwork/studies/README.md) holds 129 AI-drawn studies of named Khmer ornaments
  and heritage. No Khmer artist or specialist has reviewed them. The pilot motif, permissions and
  reviewers are pending (documents 06 and 10).
- **Future work.** Live provider approval and connection, object storage, deployment, a Khmer
  interface locale and a package release with reviewed artwork.
- **Licensing.** The library in `packages/kbach-khmer` uses the
  [MIT License](packages/kbach-khmer/LICENSE). The rest of the repository and all artwork have no
  license yet, so do not assume any reuse terms for them.
- **Package.** Version 0.2.0 of [`kbach-khmer`](https://www.npmjs.com/package/kbach-khmer) is on
  npm, with seven geometric test shapes and the 128 unreviewed studies. The next version leaves the
  test shapes out.
