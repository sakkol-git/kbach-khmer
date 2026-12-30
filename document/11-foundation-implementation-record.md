# Kbach Khmer — Foundation implementation record

**Status** — Engineering foundation completed on 2026-12-03 for team review. This record covers the workspace, the core library foundation and two consumer examples. It is not the culturally approved border pilot in [document 4](04-technical-architecture-and-border-pilot.md), and it does not complete any release acceptance check in [document 2](02-first-release-scope-and-success-criteria.md) that depends on reviewed artwork.

**Later change (2026-12-30)** — The geometric test shapes that this record calls development fixtures left the package and the website. They are now test data only, in `packages/kbach-khmer/test/fixtures`. The text below describes the first version.

## What was built

| Part | Result |
| --- | --- |
| Workspace | pnpm workspace with `packages/kbach-khmer`, `examples/vanilla` and `examples/vue`. `apps/web` and `apps/api` hold README files describing their future responsibilities. |
| Tooling | Node.js 26 LTS, pnpm 12.25.1 with a committed lockfile, strict TypeScript 6.0.3, Vite 8 library mode, separate `tsc` declaration step, Vitest 5, ESLint 10 and Prettier 3. The root README records the versions and why they were chosen. |
| Library | ESM package `kbach-khmer` (provisional name, `private`, not published). It has explicit `exports`, a restricted `files` list, no runtime dependencies and no import side effects. |
| Asset contract | Versioned schema 1 for a horizontal repeating border: stable `id`, `revision`, technical `label`, repeat-unit size, a narrow geometry vocabulary (`rect`, `polygon`, `circle`), one foreground color, motif-size defaults and bounds, provenance and review status. |
| Engine | `renderBorder` returns one repeat tile plus CSS background values. `exportBorderSvg` returns a complete standalone border at explicit pixel dimensions. `validateBorderAsset` validates definitions. Errors are `KbachKhmerError` with `code` and `path`. |
| Development fixture | `devGeometricBorder` at `kbach-khmer/fixtures/dev-geometric-border`. It consists of plain bars, diamonds and dots created by engineering for testing. It is not exported from the package root. |
| Examples | Plain HTML/JavaScript and Vue 3 consumers. Each has labelled color and motif-size controls, visible validation messages, SVG download, a generated CSS and JavaScript snippet, and a container that ends partway through a repeat. |
| CI | GitHub Actions installs from the lockfile and runs format, lint, typecheck, tests, build and package verification on Node.js 26. It also renders from the packed tarball on Node.js 22 and 24. There are no publishing credentials or release steps. |

## Decisions

| Decision | Reason |
| --- | --- |
| Motif size is the rendered width of one repeat unit in CSS pixels. Height is derived from the repeat unit's aspect ratio. | One number controls scale, and proportions cannot be distorted. |
| Initial color format is `#RRGGBB` only, normalized to lowercase. | A small format is easy to document and validate. Other formats can be added deliberately later. |
| Geometry is a narrow validated vocabulary instead of SVG markup. Shapes must lie inside the repeat unit. | The engine never parses arbitrary SVG and does not claim to sanitize it. Uploaded-SVG validation belongs to the future backend ([document 7](07-artwork-and-export-standard.md)). |
| All geometry of one color is written as a single `<path>` with clockwise-wound subpaths. | Separate elements that meet at a shared edge produced faint anti-aliasing seams at fractional motif sizes (see evidence E6). A single path removes them, and consistent winding makes overlapping shapes form a union. |
| `exportBorderSvg` writes every repeat unit's coordinates explicitly. It does not use `<pattern>` or `<use>`. | The output has no `id` attributes or references, opens the same way in any viewer and cannot collide with other SVGs on a page. |
| Numbers are rounded to at most four decimal places, with no exponent notation. | Output is deterministic and byte-identical across runtimes. |
| Technical limits are motif size 4–512 CSS px, export up to 8192 px, at most 256 shapes and 256 polygon points. | These bounds protect memory and output size. They are provisional engineering limits, **not cultural or design rules**. Each asset declares its own narrower motif range. |
| A `development-fixture` asset must be `not-reviewed`. A `release-snapshot` asset must be `approved`. | The software cannot present a fixture as reviewed artwork. |
| The fixture lives in `src/fixtures/` and has its own subpath. `src/assets/` stays empty. | Development material stays separate from future approved release assets. |
| PNG export is not in the core. | It needs a browser canvas, which belongs to the future playground. |
| TypeScript 6.0.3 instead of 7.x. Prettier 3.10.1 and Vue 3.5.46 instead of releases published on the day of setup. | typescript-eslint 8.74 supports only `typescript < 6.1`. pnpm's default minimum-release-age policy flagged same-day releases. |

## Verification evidence

The following checks were run locally on macOS with Node.js 26.3.0 and pnpm 12.25.1.

| ID | Check | Result |
| --- | --- | --- |
| E1 | `pnpm format:check`, `pnpm lint`, `pnpm typecheck` | Pass. Type checks cover the library, its tests, the JavaScript example (`checkJs`) and the Vue example (`vue-tsc`). |
| E2 | `pnpm test` (Vitest, Node environment) | 65 tests pass. They cover default and custom rendering, aspect ratio, fractional sizes, determinism, CSS data-URL encoding, single-tile versus complete-border export, partial repeats, path winding, absence of `id` attributes, and rejection of invalid colors, non-finite and out-of-range sizes, unknown options, invalid export dimensions, unsupported schema versions and malformed definitions. A separate test imports and renders while access to browser and network globals throws. |
| E3 | `pnpm build` | The library and both examples build. |
| E4 | `pnpm verify:package` | The tarball contains only `package.json`, `README.md` and `dist/` (JavaScript and declarations). It was installed with npm into a temporary project outside the workspace and resolves there. A bare Node.js process with browser globals made to throw imports the root and the fixture subpath and renders. Internal paths are rejected with `ERR_PACKAGE_PATH_NOT_EXPORTED`. A TypeScript consumer type-checks against the packed declarations with `moduleResolution: nodenext`, including expected errors for unknown options, missing export width and a fixture import from the root. |
| E5 | Browser inspection of both production example builds at 360 and 1280 px viewport widths | No horizontal page overflow at either width. Borders are `aria-hidden` and absent from the accessibility tree. Controls have accessible names, are reachable by keyboard and show a visible focus outline. Invalid color and out-of-range size show the library's error, mark the field `aria-invalid` and keep the last valid border. Fractional motif sizes (47.3 and 33.75) repeat cleanly, and the 301.5 px container ends partway through a repeat. |
| E6 | Independent check of downloaded SVGs | Downloads from both examples were byte-identical (SHA-256) to `exportBorderSvg` output generated in Node.js with the same settings. They are well-formed XML (`xmllint`) and render in macOS Quick Look at 1280 × 16 and 1280 × 12 px with the requested colors. The first measurement found lighter boundary pixels at 47.3 px motif size where separate shapes met at tile edges. After the single-path change, boundary pixels match their neighbours at both 48 and 47.3 px. |

## Checks not run here

- The GitHub Actions workflow has not run, because nothing was pushed. Its steps match the local commands, but the hosted run is unverified.
- Node.js 22 and 24 compatibility is configured in CI only. Locally, only Node.js 26 was used.
- Screen-reader testing (VoiceOver or NVDA) was not performed. Checks used the browser accessibility tree.
- CSS background seams were inspected visually in Chromium at 360 px. They were not measured pixel by pixel in several browsers. Firefox and Safari were not tested.

## Limitations

- The fixture is **not approved Khmer artwork**. It has no Khmer name, cultural meaning, source or reuse permission. Original artwork and cultural review remain outstanding.
- The website, backend, database, object storage, authentication, uploads, review workflow, release snapshots, PNG export and package publication are future work.
- Only the horizontal border type, one color slot and the three-shape geometry vocabulary exist. Real artwork may need curves (path commands) and more color slots, which will need a schema version decision.
- `cssText` and the inline-style approach suit decorative backgrounds only. Accessible text alternatives for meaningful imagery remain a catalog concern.
- Code and artwork licensing has **not been decided**. No license file is included, and the package is marked `private`.

## Next stage

1. Select the pilot motif, source, permission evidence and reviewer ([documents 6](06-asset-and-cultural-documentation-guide.md) and [10](10-thesis-outline-and-evidence-log.md)).
2. With the design lead, test whether the schema 1 geometry vocabulary can represent the pilot drawing. If not, propose schema 2, for example a restricted path command set.
3. Decide code and artwork licenses and the public package name.
4. Scaffold `apps/api` (NestJS, PostgreSQL, object storage) for draft, review and publication. Scaffold `apps/web` (Next.js) for the catalog and playground with PNG export.
5. Generate the first approved asset into `src/assets/`, add its `./assets/<id>` export, and repeat the E4–E6 checks with the reviewed artwork on the YAD page prototype.
6. Add entries E1–E6 to the evidence register in document 10 once the team accepts this record.
