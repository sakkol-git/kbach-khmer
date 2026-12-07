# Kbach Khmer

Kbach Khmer is a framework-independent JavaScript library that helps frontend developers use
reviewed Khmer ornament and documented design principles in digital interfaces. The library is
the core product. A future website will provide discovery, documentation and customization. A
future backend will manage artwork, metadata, review and publication.

> **Current stage: engineering foundation.** The library renders a horizontal repeating border
> from a validated asset definition. The only asset is a **development fixture** made of plain
> geometric test shapes. **It is not Khmer artwork and has not been culturally reviewed.**
> Original artwork, cultural review, the website, the backend and package publication are still
> to come. See the
> [foundation implementation record](document/11-foundation-implementation-record.md).

## Repository structure

```text
apps/
  web/                  # Reserved: future catalog, docs and playground (README only)
  api/                  # Reserved: future asset management API (README only)
packages/
  kbach-khmer/          # The library (TypeScript → ESM + declarations)
    src/
      engine/           # Asset contract, validation, SVG/CSS generation
      assets/           # Reserved for approved, reviewed release assets (empty)
      fixtures/         # Development fixture (NOT Khmer artwork)
      index.ts          # Public API
    test/               # Vitest tests
examples/
  vanilla/              # Plain HTML + JavaScript consumer (Vite)
  vue/                  # Minimal Vue 3 consumer (Vite)
design/
  tokens.css            # Draft design tokens for the future website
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
| `pnpm build`           | Builds the library (JS + declarations), then both examples                                                       |
| `pnpm typecheck`       | Builds the library, then type-checks library, tests and both examples                                            |
| `pnpm lint`            | ESLint                                                                                                           |
| `pnpm format`          | Prettier (write)                                                                                                 |
| `pnpm format:check`    | Prettier (check only)                                                                                            |
| `pnpm test`            | Library unit tests (Vitest, Node.js environment)                                                                 |
| `pnpm design:contrast` | Checks WCAG contrast of the draft design tokens in both themes                                                   |
| `pnpm verify:package`  | Packs the library, inspects the tarball, installs it outside the workspace and checks runtime, exports and types |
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

## Status and open decisions

- **Artwork and cultural review.** No original or approved Khmer artwork exists in the repository
  yet. The pilot motif, names, sources, permissions and reviewers are pending (documents 06
  and 10).
- **Future work.** Website, backend, database, object storage, authentication, uploads, the review
  workflow, PNG export and package publication.
- **Licensing.** Code and artwork licenses are **not yet decided**. No license file is included.
  The team must make that decision explicitly. Until then, do not assume any license or reuse terms.
- **Package name.** `kbach-khmer` is provisional and is not published. The package is marked
  `private`.
