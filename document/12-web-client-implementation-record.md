# Kbach Khmer — Web client implementation record

**Status** — First version of the website completed on 2026-12-07 for team review. It applies the decisions recorded so far: the flows and wireframes in [document 8](08-user-flows-and-wireframes.md), the interaction references and design-system direction, the draft design tokens in `/design`, and the Kantumruy Pro decision in [document 10](10-thesis-outline-and-evidence-log.md). It builds on the library foundation in [document 11](11-foundation-implementation-record.md). Every asset shown is a development fixture, so this version does not complete any release check in [document 2](02-first-release-scope-and-success-criteria.md) that depends on reviewed artwork.

## What was built

| Part | Result |
| --- | --- |
| App | `apps/web`: Next.js 16.5 (App Router) and React 19.3 in the pnpm workspace. It uses the workspace `kbach-khmer` package through its public `exports`, the same way an installed consumer would. All routes are statically generated. |
| Home (`/`) | States the project's purpose and pre-release status. Shows the three fixtures rendered live and labelled as test patterns, a working code sample beside its own output, three principles and a "what exists today" list that separates ready, not-yet and later work. |
| Catalog (`/catalog`) | Search over Khmer and English names, aliases and IDs, with Unicode NFC normalization. Category and review-status filters, a live result count, clear filters, an empty state and a shareable URL (`?q=&category=&review=`). Each card shows a labelled preview, both name fields, category, revision and review status. |
| Asset page (`/assets/[id]`) | A playground with color picker and hex field, motif-size slider and number field, reset, a magnified single-tile view on a transparency grid, and a repeat view at 360, 768, 1280 px or full width. SVG and PNG export with width, optional height and a PNG background option. Code tabs for JavaScript, Vue, React and CSS that use the current settings. Credits and reuse, cultural context, review history and technical details. |
| Docs (`/docs`) | Status, installing from a local tarball (the package is not published), quick start, API and technical limits taken from `TECHNICAL_LIMITS`, errors, the asset contract, framework examples, accessibility guidance, development fixtures and versions. A table of contents stays visible on wide screens. |
| Shared shell | Skip link, sticky header with the bilingual wordmark, navigation with the current page marked, library version badge and a system, light or dark theme switch. The footer states pre-release status, fixture-only content and that licensing is undecided. A custom 404 page. |
| Library additions | Two more development fixtures, `dev-stepped-border` and `dev-dotted-border`, at their own subpaths, so the catalog, search and filters can be tested with more than one asset. Both are `development-fixture` and `not-reviewed`. Package verification now covers all three. |
| Tests and tooling | 27 Vitest unit tests for the website. The React Hooks and Next.js ESLint plugins are wired into the root flat config. CI runs the contrast check and disables Next.js telemetry. |

## Decisions

| Decision | Reason |
| --- | --- |
| The interface text is English for this version. Asset names are bilingual fields, and a missing Khmer name is shown as "not assigned". | Inventing Khmer interface text or names would break the rule against unreviewed cultural content. A Khmer locale needs reviewed translations. Recorded in document 10. |
| The catalog is a static list (`src/lib/catalog.ts`) that pairs each library asset with the documentation record from [document 6](06-asset-and-cultural-documentation-guide.md). Source, reuse terms and cultural notes are empty for fixtures. | There is no backend yet. The record shape is ready for API data, and the empty fields are shown honestly instead of being filled with placeholder claims. |
| Fonts are self-hosted with Fontsource packages (Geist, Geist Mono, Kantumruy Pro). | No requests to third-party font servers, and the versions are fixed in the lockfile. All three fonts use the SIL Open Font License. |
| Plain CSS on the shared tokens, with CSS modules for page layouts. No CSS framework. | `/design/tokens.css` stays the single source of truth, and the site has no styling dependency to upgrade. |
| A new token, `--color-control-selected`, marks the selected item in segmented controls and tab lists. | In the dark theme, raised surfaces and control fills share the same step, so the selected item was invisible. The new pair is in the contrast check. |
| The playground keeps each field's text separate from its last valid value. | The preview, code and exports stay usable while someone is typing, and an invalid value shows an error without clearing the preview. |
| PNG export runs in the browser through a canvas, limited to 4096 px per side and 16.7 megapixels. | A canvas that size already needs about 64 MB. SVG export, which comes from the library, stays the route for larger files (up to 8192 px). |
| The export form uses the app's own messages instead of the browser's validation bubbles. | Messages are announced in a live region, name the field and say what to do. |
| Theme choice is stored in `localStorage` and applied by a small inline script before first paint. | There is no flash of the wrong theme, and the system theme stays the default. |
| `eslint-config-next` is not used. The React Hooks and Next.js plugins are configured directly. `jsx-a11y` is not added. | `eslint-config-next` and `eslint-plugin-jsx-a11y` do not yet support ESLint 10. Accessibility was checked in the browser instead (W5). |
| Pages ask search engines not to index them (`robots: noindex`). | The site is pre-release and shows only test patterns. |
| Contributor, review and publication screens are deferred. | They need `apps/api`. Recorded in document 10. |

## Verification evidence

The following checks were run locally on macOS with Node.js 26.3.0 and pnpm 12.25.1 on 2026-12-07.

| ID | Check | Result |
| --- | --- | --- |
| W1 | `pnpm check`: format, lint, contrast, typecheck, tests, build and package verification | Pass. The type check includes `next typegen` route types for the website. All contrast pairs pass in both themes, including the new selected-control pair. |
| W2 | Unit tests | 66 library tests and 27 website tests pass. Website tests cover catalog integrity (assets validate, IDs are unique, every import path exists in the library's `exports`, fixtures carry no Khmer name, reuse terms or cultural notes), search across English, aliases, IDs and Khmer text including decomposed input, filters, URL round trips, generated code for every tab, PNG size limits, error messages and theme parsing. |
| W3 | `next build` | Every route is prerendered as static HTML: home, catalog, docs, the 404 page and one page per catalog asset. |
| W4 | `pnpm verify:package` | Pass with all three fixture subpaths importing and validating from the packed tarball. |
| W5 | Browser checks of the production build (`next start`) in Chromium at 360 and 1280 px | Home, catalog, docs, two asset pages and a 404 have no horizontal page overflow at either width. Each page has one `h1`, and every input, select and button has an accessible name. The skip link is the first Tab stop. The theme switch persists across pages. `/catalog?q=dot` opens with the search filled and one matching result. Ornament previews are announced as images with text alternatives, and decorative repeats are hidden. |
| W6 | Playground behavior and exports | An invalid hex color and a motif size of 500 px show field errors while the preview keeps the last valid border. At a fractional size (47.3 px) and a custom color, SVG export produced a 1280 × 24 file with the chosen fill. PNG export produced a 1280 × 24 image whose decoded pixels contain the chosen color and keep transparency. A 9000 px width shows the library's limit message. |

During these checks, four problems were found and fixed: the selected segment was invisible in the dark theme, the header crowded the theme switch at 360 px, long code lines widened the docs and asset pages on small screens, and the result count read "1 asset match".

## Checks not run here

- No screen-reader test (VoiceOver or NVDA). Checks used the browser accessibility tree.
- Firefox and Safari were not tested. Only Chromium was used.
- Downloads were captured inside the page rather than through the browser's save dialog. The file contents were checked; the dialog was not.
- The site was not deployed, and no performance audit (for example Lighthouse) was run.
- Behavior with JavaScript turned off was not checked. Pages are prerendered, but the playground and filters need JavaScript.
- The GitHub Actions workflow has not run, because nothing was pushed.

## Limitations

- All content is development fixtures. There is no Khmer artwork, Khmer name, source, reuse permission or cultural note to show yet.
- The catalog is static. Adding an asset currently means a library release and a code change.
- The Khmer wordmark in the header (ក្បាច់ខ្មែរ) has not been reviewed by the documentation lead.
- The interface is English only.
- The accent color is still the provisional token value from `/design`.
- Code and artwork licensing is undecided, and the site says that nothing on it grants reuse rights.

## Next stage

1. Review this version with the team and supervisor, especially the wording on fixtures, licensing and project status.
2. Have the documentation lead review the Khmer wordmark and confirm how bilingual names are displayed.
3. Replace the static catalog with `apps/api` data once the backend exists, then add the contributor, review and publication screens from document 8.
4. Add the first reviewed asset when it is approved, and repeat checks W2, W5 and W6 with it.
5. Run screen-reader, Firefox and Safari checks before any external evaluation in [document 9](09-evaluation-plan.md).
6. Add entries W1–W6 to the evidence register in document 10 once the team accepts this record.
