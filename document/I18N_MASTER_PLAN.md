# English–Khmer interface: master plan

Status: phase 1 is built and waits for the documentation lead's decisions on terms (step 1.1). Phase 2 and step 3.1 are built, with Khmer switched off by default. The remaining steps are proposals. Section 2 describes the website before this work. Checked against `main` at commit 51cb24d on 2026-12-30. Paths are relative to the repository root; `web/` is short for `apps/web/src/` and `api/` for `apps/api/src/main/java/com/khmercanvas/api/`.

Labels used below: **[C]** confirmed in the repository or by a command run for this plan, **[D]** stated in official documentation, **[A]** assumption to check during implementation.

## 1. Executive recommendation

1. **Use `next-intl` 4 without locale-based routing.** URLs stay as they are. The locale lives in one cookie, `KHMERCANVAS_LOCALE`.
2. **Resolve the locale on the server for every request**, in this order: valid saved cookie, then the browser's `Accept-Language`, then English. The first HTML response is already in the right language, so there is no flash and no hydration mismatch.
3. **Switch with a Server Action that sets the cookie.** Next.js returns the re-rendered UI in the same round trip without unmounting it, so the route, query string and unsaved Studio input survive.
4. **Replace the existing prototype.** `web/components/LanguagePreview.tsx` is a development-only switch with 44 draft Khmer labels keyed by their English text. Move its translations into message files, then delete it.
5. **Translate API failures in the website from stable codes.** Keep the API's English `message` unchanged. Only one additive API field is needed, for per-field validation codes (step 5.2).
6. **Keep Khmer off in production until a fluent reviewer signs it off.** Document 10 already records this condition: "Add a Khmer interface locale once reviewed translations exist." One build setting, `NEXT_PUBLIC_KHMERCANVAS_KHMER_UI`, controls it and is also the rollback. While it is off, pages stay prerendered.

The main cost: reading a cookie in the root layout makes every page render per request. Today `/`, the seven `/docs` pages, all 128 study pages and the fixed Studio pages are prerendered **[C]**. Search engines can index the public pages since 2026-12-30, so it is a real cost: measure it in step 2.2 before going further. Section 9 states when to choose URLs instead.

The work is mostly extraction. The scan from step 1.2 finds **1,362 strings in 84 files**: about 660 in Studio, 284 in the documentation, 138 on asset pages and 280 elsewhere. The largest files are `DesignerScreens.tsx` (157), `docs/reference/page.tsx` (102), `ReviewScreens.tsx` (87) and `workflow/parts.tsx` (62).

## 2. Current architecture and evidence

### Stack

| Item | Finding | Evidence |
|---|---|---|
| Workspace | pnpm 12.25.1, Node 26, TypeScript 6.0.3 **[C]** | `package.json`, `.nvmrc` |
| Website | Next.js 16.5.0 App Router, React 19.3.1, Tailwind 4.3.5 **[C]** | `apps/web/package.json` |
| API | Java 21, Spring Boot 4.2.0, PostgreSQL, Flyway **[C]** | `apps/api/pom.xml`, `apps/api/src/main/resources/db/migration/` |
| Tests | Vitest in the `node` environment, `*.test.ts` only. No component or browser tests **[C]** | `apps/web/vitest.config.ts` |
| Checks | `pnpm check` (includes `design:contrast` and `design:values`) and three CI jobs **[C]** | `package.json`, `.github/workflows/ci.yml` |
| Deployment | The website runs on Vercel, and document 16 plans the API on Railway. The live site was not opened for this plan | `apps/web/README.md`, `document/16-api-integration-master-plan.md` |
| i18n library | None before this plan; `next-intl` 4.17.5 since step 2.1 **[C]** | `apps/web/package.json` |

### How the relevant parts work

- **Root layout.** `web/app/layout.tsx` hard-codes `<html lang="en">`, the skip link, the footer and default metadata. It already has `suppressHydrationWarning` and an inline theme script (`web/lib/theme.ts`).
- **Prototype.** `LanguagePreview` keeps `khmer` in `useState`, so it is lost on reload. `LanguageSwitch` returns `null` outside development. `useLabel()` and `<Label>` are used by 14 other files. Most body text on those pages is still hard-coded.
- **Navigation.** `web/components/SiteNav.tsx` renders `LanguageSwitch` and `ThemeToggle` in one group. Below 640 px the group sits inside the menu panel.
- **Rendering.** `catalog/page.tsx` reads `searchParams`; `assets/[id]/page.tsx` sets `force-dynamic`. A build on 2026-12-30 prerenders `/`, `/docs/*`, 128 `/docs/studies/[id]` pages and the fixed `/studio/*` pages **[C]**. The SVG routes under each study and the share images do not use the root layout, so they stay static. Studio screens are client components behind `StudioGate`.
- **Authentication.** Studio sessions belong to the Spring API: an HttpOnly cookie plus a CSRF token held in memory (`web/lib/api/client.ts`). The mode is `local`, `simulator`, `demo` or `disabled`. On a demo website (`NEXT_PUBLIC_KHMERCANVAS_DEMO=true`) some texts change: reviews are called "Test review only", never "Culturally verified". `StudioMember` holds an ID, display name, roles and status. **There is no user-preference store.**
- **Cross-tab updates.** `StudioGate` already uses `BroadcastChannel("khmercanvas-studio")`. The locale sync below copies this pattern.

### What the API returns

`ApiError` is `{ code, message, fieldErrors, issues }` (`api/base/error/ApiError.java`).

| Part | Stable? | Consequence |
|---|---|---|
| `code` | Yes, 15 values in `ErrorCode.java`; the client adds `UNAVAILABLE` and `BAD_RESPONSE` | Translate in the website |
| `message` | English prose; some include IDs, versions or limits | Keep as English technical detail |
| `fieldErrors` | Stable field **names**, English prose **values** | The website cannot tell "ID taken" from "ID malformed": needs step 5.2 |
| `issues` | Stable `code` (30 in `packages/svg-import/src/issues.ts`), English `message` and `fix` | Translate by code |
| `SourceFile.notes` | Plain English strings, stored with the record, no code | Stays English; see exceptions |
| Enum values | Stable (`changes-requested`, `horizontal-border`, `CULTURAL_REVIEWER`) | Translate in the website |

The API sends no email or notification: no mail dependency or template was found. The website has no toast system; it uses inline `role="status"` and `role="alert"` text.

### Five findings that shape the design

1. **The global Khmer CSS rules will break code and change every heading.** `design/tokens.css` has unlayered `:lang(km)` rules. One sets font, line height and letter spacing; another sets every Khmer `h1` and `h2` in Moul, a display face with one weight. Today they match small spans. With `<html lang="km">` they match *every* element, and unlayered CSS beats Tailwind's layered utilities. Code would lose its monospace font, and long interface headings would turn into Moul. Fix this **before** changing `<html lang>` (step 2.4).
2. **Some screens store finished sentences in state.** Examples: `Message.text` in `DesignerScreens.tsx`, `status.text` in `SourceEvidence`, `Attempt.failure` in `ArtworkImport.tsx`. These would stay in the old language after a switch. Store a key and values instead.
3. **Labels live in plain modules**, which cannot call hooks: `WORKFLOW_VIEWS`, `STATUS_LABEL`, `statusText()`, `EVENT_LABEL`, `KIND_LABEL`, `ROLE_LABEL`, `CLAIM_VERDICT_LABEL` and `submissionIssues()` in `web/lib/workflow/model.ts`; `CLAIM_KINDS` in `claims.ts`; `ROLE_NAMES` in `studio.ts`; `describeFailure()` in `write.ts`; `describeError()` in `errors.ts`; `checkPngSize()` in `export.ts`; `REVIEWED_TEXT` and `PURPOSE_LABEL` in `catalog.ts`; parser errors in `live-example.ts`; `pageRange()` in `pagination.ts`; the point counts in `drawing-view.ts`.
4. **Sentences are assembled from fragments.** For example `` `Untitled ${KIND_LABEL[kind].toLowerCase()}` ``, `` `${what} could not be loaded.` ``, `statusText(revision).toLowerCase()` inside a sentence, `plural()` in `catalog/page.tsx` and `drawing-view.ts`, and `noun: [string, string]` in `Pagination`. Each needs one complete message.
5. **Dates use fixed locales.** `formatTime()` in `workflow/parts.tsx` uses `en-GB` in the browser's time zone. `AssetDetail.tsx` uses `en` in UTC. Keep both time-zone behaviors.

## 3. Research findings and sources

### Approaches compared

| Approach | Fits because | Rejected or chosen because |
|---|---|---|
| **`next-intl` without routing** | Server and client components, ICU plurals, rich text with links, typed keys | **Chosen.** Smallest change that covers every need |
| `next-intl` with `/[locale]` URLs | Shareable language, search indexing, static rendering per locale | Every route file moves and every hand-built path changes (`filtersToSearch`, `playground-link.ts`, `canOpen()`, `StudioNav`). Search engines can index the public pages since 2026-12-30, but only in English while Khmer is off. Same message files, so it can follow later |
| Extend `LanguagePreview` | No dependency | Keys are English sentences, no plurals or rich text, client only, no persistence. Would mean rebuilding a library |
| Next.js dictionaries only | Official pattern | Plain objects; plurals, typed arguments and client access would be custom code |

### What the documentation says

| Topic | Finding | Source |
|---|---|---|
| Version | `next-intl` 4.17.5 is current; peer ranges include Next 16 and React 19 **[D]** | [npm registry](https://registry.npmjs.org/next-intl/latest) |
| Setup without routing | `src/i18n/request.ts`, `createNextIntlPlugin()`, `NextIntlClientProvider`; locale may come from `cookies()` **[D]** | [App Router setup](https://next-intl.dev/docs/getting-started/app-router) |
| Provider | Inherits locale, messages, time zone and formats from the server. `onError` and `getMessageFallback` are not inherited. Nested providers do not merge messages **[D]** | [Configuration](https://next-intl.dev/docs/usage/configuration) |
| Client payload | All messages go to the client unless a subset is passed **[D]** | [Server and client components](https://next-intl.dev/docs/environments/server-client-components) |
| Messages | ICU plural and select, `t.rich`, `t.has`. Keys should be IDs, not sentences. Select values allow only letters, digits and underscores **[D]** | [Translations](https://next-intl.dev/docs/usage/translations) |
| Typed keys | Augment `AppConfig` with `Locale` and `Messages` **[D]** | [TypeScript](https://next-intl.dev/docs/workflows/typescript) |
| Cookies and rendering | Reading `cookies()` in a layout makes the route dynamic (without Cache Components) **[D]** | `apps/web/node_modules/next/dist/docs/app/api-reference/functions/cookies.md` |
| Switching | After a Server Function sets a cookie, Next.js can return updated UI in one round trip; "the UI is not unmounted" **[D]** | Same file |
| Refresh | `router.refresh()` keeps `useState` and scroll position **[D]** | `.../functions/use-router.md` |
| Khmer plurals | One category, `other` **[D]**, also returned by Node 26 **[C]** | [CLDR plural rules](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html) |
| Khmer text | Words are not separated by spaces; spaces separate phrases **[D]**. The W3C page gives no line-height or letter-spacing rule | [Khmer layout requirements](https://www.w3.org/TR/khmr-lreq/) |
| `lang` | Set it on `<html>` and on inline text in another language **[D]** | [W3C](https://www.w3.org/International/questions/qa-html-language-declarations), [WCAG 3.1.2](https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html) |

Local formatting check on Node 26.3 **[C]**: `km` is supported. A date formats as `30 ធ្នូ, 04:05 PM` and a number as `12,345.6`, with Latin digits. Set `hourCycle: "h23"` so Khmer keeps the current 24-hour style. There is no currency in the product.

`apps/web/AGENTS.md` tells developers to read the bundled Next.js docs before writing code. Follow that for each step.

## 4. Translation coverage inventory

Counts come from the step 1.2 scan of JSX text, text attributes and sentence-like literals; `apps/web/hardcoded-baseline.json` has the number for every file. They size the work; they are not a coverage claim.

| Area | Existing file or symbol | Current text source | Proposed translation method | Priority | Verification |
|---|---|---|---|---|---|
| Shell: skip link, footer, logo label | `web/app/layout.tsx` (12) | JSX | `shell` namespace, server | P0 | Both languages on every route |
| Navigation, menu, theme labels | `SiteNav.tsx`, `ThemeToggle.tsx` | `Label` and constants | `shell`, client | P0 | Keyboard and screen reader |
| Catalog page, filters, results, pagination, empty state | `catalog/page.tsx`, `CatalogControls.tsx`, `CatalogList.tsx`, `loading.tsx`, `Pagination.tsx`, `Wall.tsx` (~42) | JSX, `plural()`, `pageRange()` | `catalog`; ICU plural; `t.rich` for links | P0 pilot | Filters, counts and paging |
| Public API failure | `PublicApiError.tsx`, `lib/api/public.ts` | `what` fragment and API text | `errors` by code; full sentence per `what` | P0 pilot | Stop the API and reload |
| Homepage | `web/app/page.tsx`, `HomeStory.tsx`, `InUse.tsx`, `ArtworkDrawing.tsx` (~73) | JSX | `home` | P1 | Visual check |
| Asset page, playgrounds, export, quick preview | `assets/[id]/*`, `QuickPreview.tsx`, `ColorPresets.tsx`, `CopyButton.tsx`, `ClaimText.tsx` (~166) | JSX, helpers | `asset` | P1 | Edit, copy and export |
| Library option errors | `lib/errors.ts` `describeError()` | `KbachKhmerError.code` and `path` | `errors.option.*` with limits; English detail as fallback | P1 | Invalid size and color |
| PNG limits | `lib/export.ts` `checkPngSize()` | Returned string | Return key and values | P1 | Size 0 and 5000 |
| Not-found page | `web/app/not-found.tsx` | JSX | `shell.notFound` | P1 | Unknown URL |
| Unexpected crash page | `web/app/error.tsx`; no `global-error.tsx` | JSX; Next.js default for the global case | `shell.error`; leave the global fallback English | P2 | Forced error |
| Studio gate and sign-in | `StudioGate.tsx`, `StudioNav.tsx`, `StudioHome.tsx` (~80) | JSX | `studio` | P1 | Simulator sign-in and out |
| Shared workflow parts | `components/workflow/parts.tsx` (62) | JSX and helpers | `workflow` | P1 | All Studio screens |
| Status, event, kind and role names | `lib/workflow/model.ts`, `studio.ts`, `lib/catalog.ts`, `lib/claims.ts` | Constant maps from enum values | `workflow.status.*` etc.; keys equal API values | P1 | Every enum value has a key |
| Designer screens and import | `DesignerScreens.tsx` (157), `ArtworkImport.tsx` (40), `ClaimsEditor.tsx`, `SvgGuide.tsx`, `TextField.tsx` | JSX, state strings, `window.confirm` | `designer` | P1 | Create, save, submit, stale |
| Reviewer, cultural reviewer, publisher, team | `ReviewScreens.tsx`, `CulturalReviewScreens.tsx`, `PublishScreens.tsx`, `TeamMembers.tsx` (~215) | JSX and helpers | `review`, `culturalReview`, `publish`, `team` | P1 | Full workflow |
| Client-side validation | `model.ts` `submissionIssues()` | Returned English | Return field codes; `validation` | P1 | Submit an empty form |
| Write outcomes | `write.ts` `describeFailure()` | Returned English | Return keys; `errors.write.*` | P1 | Offline save, stale save |
| API errors | `ErrorCode.java`, `client.ts` | Code and English prose | `errors.api.<CODE>` | P1 | One test per code |
| API field errors | `DraftFieldsValidator`, `ApplicationServiceImpl`, `StudioMembers`, `ArtworkVerifier`, `PublicationService` | English prose | Additive `fieldErrorCodes` | P2 | API integration tests |
| SVG importer findings | `issues.ts` (30 issue codes, 5 note codes) | English `message` and `fix` | `svgImport.<CODE>.{message,fix}`; English detail below | P2 | Key exists for every code |
| Page metadata | 23 `metadata` exports, two `generateMetadata` | Static objects | `generateMetadata` with `getTranslations` | P1 | Tab titles |
| Documentation pages and study pages | `web/app/docs/**`, `LiveExample.tsx`, `lib/live-example.ts` (~305) | JSX and constants | `docs`; client namespace `liveExample` for the editable examples | P3 | Technical and language review |
| Dates and sizes | `formatTime`, `formatBytes`, `AssetDetail.tsx` | Fixed locales | One locale-aware helper module | P1 | Fixed-date unit tests |

### Content that stays as it is

| Content | Reason |
|---|---|
| Asset names, summaries, credits, reuse terms, reviewer comments | Entered by people. Show with the right `lang`; never machine-translate. `CONTRIBUTING.md` and document 06 require review for Khmer names |
| "KhmerCanvas", "Kbach Khmer", "MEAKEA" | Brand names. Document 10: no Khmer-script wordmark has been approved |
| Asset IDs, checksums, `viewBox`, versions, hex colors, `local-dev` | Technical values |
| Study records (`kbach-khmer/studies.json`): names, summaries, sources, open questions | Unreviewed source material from the package. Show with the right `lang`; do not translate it without a cultural review |
| Share images (`opengraph-image.tsx`) | Social sites fetch them without the visitor's cookie, so they have one language |
| Code samples and API symbol names | Code. Mark `lang="en"` |
| API JSON, enum values, URL parameters | Contracts |
| API `message` text under "Technical details" | Diagnostic; mark `lang="en"` |
| Simulator account names in `LocalMeakea.java` | Demo identities, local only |
| `examples/*`, `packages/*` errors, READMEs, OpenAPI text, `document/` | Developer material, not the platform interface |

### Content that needs its own strategy

- **Published asset metadata** comes from the database. `nameEn` and `nameKm` exist; `summary`, `source` and `reuseTerms` have one language. In Khmer, show `nameKm` first when present, otherwise `nameEn` with `lang="en"`. Adding `summaryKm` is a product and schema decision, not part of this plan.
- **Fixture text** in `web/lib/catalog.ts` (`CATALOG`: names and summaries) no longer appears in the catalog; pages use it only for sample artwork and `/docs/reference`. Leave it in English.
- **Cultural claims** are written by designers and judged one by one. Show them as written, with `lang` from the existing `langOf()`. Translate only the labels around them.
- **Conversion notes** (`SourceFile.notes`) are stored as English strings. Leave old records in English.

## 5. Proposed architecture and folder structure

```text
apps/web/
  messages/
    en/  shell.json catalog.json home.json asset.json errors.json validation.json
         studio.json workflow.json designer.json review.json culturalReview.json
         publish.json team.json liveExample.json
         svgImport.json docs.json
    km/  (same files)
    review-status.json       review status per Khmer file
  src/
    i18n/
      config.ts              locales, default, cookie name, isLocale()
      resolve.ts             pure: cookie + Accept-Language + setting -> locale
      resolve.test.ts
      messages.ts            loads namespaces; fills missing Khmer from English
      messages.km.ts         the Khmer files, loaded only for Khmer
      request.ts             next-intl request configuration
      actions.ts             setLocale() Server Action
      format.ts              formatTime(), formatBytes()
      messages.test.ts       key, argument and enum parity
      hardcoded.test.ts      hard-coded English scan with a shrinking baseline
    components/
      LanguageSwitch.tsx     visible control; refreshes other open tabs
    global.d.ts              typed locale and message keys (tsconfig.json includes only src/)
```

`next.config.ts` exports `createNextIntlPlugin("./src/i18n/request.ts")(nextConfig)`. The path argument is optional because this is the default location; keep `turbopack.root` and `outputFileTracingRoot` unchanged.

### Core code

Built in phase 2; the files are the reference:

- `config.ts`: languages, their own names, the cookie name and the `KHMER_UI` setting.
- `resolve.ts`: a pure function, cookie, then `Accept-Language`, then English.
- `request.ts`: returns English at once while `KHMER_UI` is off, without reading the cookie. This keeps pages prerendered.
- `actions.ts`: `setLocale()` saves the choice for one year.

### Rules

- **Keys** are IDs that describe purpose: `catalog.empty.title`. Never an English sentence. Enum keys equal the API value: `workflow.status.changes-requested`.
- **Shared or specific.** Text used by two or more features goes in `shell`, `workflow` or `errors`. Everything else stays with its feature. Do not share a word only because the English matches: "Review" is a noun in one place and a verb in another.
- **One message per sentence.** Use arguments, `plural` and `t.rich`. Never join translated parts or call `.toLowerCase()` on one.
- **`select` values** cannot contain dashes. For statuses, use one key per value instead.
- **State** holds a key and values, or the `ApiError` itself. Translate while rendering.
- **Plain modules** return codes or keys. Components translate them.
- **Typed keys.** Augment `AppConfig` with `Locale` and `Messages` from the English files. Do not use the experimental generated declarations; `messages.test.ts` checks that arguments match.

### Loading and payload

- `messages.ts` imports only the active locale, plus English for the fallback.
- The root provider passes only client-side public namespaces: `shell`, `catalog`, `asset`, `errors`, and those used by client components on the homepage (`HomeStory`, `InUse`, `Compare`) and in the docs (`LiveExample`).
- `web/app/studio/layout.tsx` adds a nested provider. Nested providers do not merge, so pass the public **and** Studio namespaces together.
- `docs` and `home` body text stay on the server and are never sent as message data.
- No extra cache is needed: messages are bundled modules.

### Fallback and reporting

`loadMessages("km")` deep-merges Khmer over English, so a missing Khmer key shows English instead of a key or a crash. Because the merge hides gaps at run time, `messages.test.ts` reports them. A key missing from **English** is a bug: let next-intl report it in development.

### Representative messages

Khmer below is a **draft for a fluent reviewer**.

```json
// messages/en/catalog.json
{
  "title": "Catalog",
  "results": "{count, plural, one {# result} other {# results}}",
  "pageOf": "Page {page} of {total}",
  "previousPage": "Previous page",
  "nextPage": "Next page",
  "outOfRange": "This page is out of range. <link>Go to the first page</link>",
  "loadFailed": "The catalog could not be loaded."
}
```

```json
// messages/km/catalog.json
{
  "title": "បណ្ណាល័យ",
  "results": "{count, plural, other {លទ្ធផល #}}",
  "pageOf": "ទំព័រទី {page} នៃ {total}",
  "previousPage": "ទំព័រមុន",
  "nextPage": "ទំព័របន្ទាប់",
  "outOfRange": "ទំព័រនេះមិនមានទេ។ <link>ទៅទំព័រដំបូង</link>",
  "loadFailed": "មិនអាចផ្ទុកបណ្ណាល័យបានទេ។"
}
```

| Key | English | Khmer draft |
|---|---|---|
| `workflow.status.draft` | Draft | សេចក្តីព្រាង |
| `workflow.status.submitted` | Awaiting review | រង់ចាំការពិនិត្យ |
| `workflow.status.changes-requested` | Changes requested | បានស្នើឱ្យកែប្រែ |
| `workflow.status.published` | Published | បានផ្សព្វផ្សាយ |
| `errors.api.FORBIDDEN` | You do not have permission to do that. | អ្នកមិនមានសិទ្ធិធ្វើសកម្មភាពនេះទេ។ |
| `errors.api.UNAVAILABLE` | The service could not be reached. Try again. | មិនអាចភ្ជាប់ទៅសេវាបានទេ។ សូមព្យាយាមម្តងទៀត។ |
| `validation.id.TAKEN` | This ID is already used. Choose another. | លេខសម្គាល់នេះមានគេប្រើរួចហើយ។ សូមជ្រើសរើសលេខសម្គាល់ផ្សេង។ |

### Usage in a real component

`web/app/catalog/page.tsx` (async server component) today builds counts with `plural()` and joins text to a link. Those parts become:

```tsx
const t = await getTranslations("catalog");

<h1 className="text-title">{t("title")}</h1>
<p role="status">{t("results", { count: total })}</p>
<p className="py-10">
  {t.rich("outOfRange", {
    link: (chunks) => <Link href={pageHref(0)}>{chunks}</Link>,
  })}
</p>
```

Client components such as `CatalogControls.tsx` use `useTranslations("catalog")`.

### Terms for human review

| Term | Current draft | Question |
|---|---|---|
| Catalog | បណ្ណាល័យ | Also means "library", which clashes with the npm library. Consider កាតាឡុក |
| Asset | ធាតុរចនា | Reads as "design element". Agree one term for the whole product |
| Border / motif | ស៊ុម / ក្បាច់ | Cultural meaning: documentation lead decides |
| Publish | ផ្សព្វផ្សាយ | Compare បោះពុម្ពផ្សាយ |
| Studio | ស្ទូឌីយោ | Transliteration or description? |
| Technical review, cultural review | ការពិនិត្យ… | Must stay clearly different: they are separate decisions by separate roles, and publication needs both |
| Revision | none yet | Must differ from "review" and "version" |
| Study | none yet | An AI-drawn, unreviewed drawing. The word must not suggest research or approval |

The full list, with owners, is [document 17](17-khmer-interface-glossary.md).

### Khmer review workflow

1. A developer adds the English message and a Khmer draft, or leaves Khmer missing.
2. `messages/review-status.json` stores, for each Khmer file: `draft` or `reviewed`, reviewer, date, and a hash of the English and Khmer files that were reviewed.
3. The reviewer reads the text **on screen** in a preview, not only in JSON, then marks the file reviewed.
4. If either file changes later, the hash no longer matches and the test reports the review as out of date.
5. The documentation lead owns terminology, as documents 03 and 10 already assign.

## 6. Language-switcher behavior

**Where.** Replace `<LanguageSwitch />` in the control group at the end of `SiteNav.tsx`, before `<ThemeToggle />`. The same header serves public and Studio pages, so one place covers every route.

**What.** A menu button with the flag and name of the current language, styled like the other bordered controls. It opens a floating list with a flag, a name and a check mark on the current language. The names are always **ខ្មែរ** (`lang="km"`) and **English** (`lang="en"`), and the button and list have a translated label ("Language" / ភាសា). The flags are decorative and hidden from screen readers. Changed on 2026-12-30 at the project owner's request; it was a two-button group without flags.

| Case | Behavior |
|---|---|
| Desktop, 640 px and up | Inline in the header beside the theme control |
| Mobile | Inside the menu panel, at least the shared control height (`--control`, 44 px). The menu stays open after a switch |
| Keyboard | Enter, Space or an arrow key opens the list; arrows, Home and End move; Escape closes it and returns to the button; Tab closes it and moves on |
| Click | The list closes and `startTransition` calls `setLocale()`. The button changes when the new UI arrives; `aria-busy` while waiting |
| Failure (offline) | Catch it, keep the current language and show a short `role="status"` message. An uncaught error in a transition would reach an error boundary |
| Route and query | Unchanged: nothing navigates |
| Unsaved Studio form | Kept. The unsaved-work guard in `DesignerScreens.tsx` reacts to links, not buttons |
| Refresh, new tab, later visit | The cookie is read on the server |
| Other open tabs | `LanguageSwitch` listens on `BroadcastChannel("khmercanvas-locale")` and calls `router.refresh()`. Without it, a later in-app navigation there could mix languages, because the shared layout is not re-fetched |
| Sign in or out | No effect: same browser, same cookie |
| Unsupported or altered cookie | Ignored; falls through to browser language, then English |

### Where the locale is stored

| Option | Decision | Trade-off |
|---|---|---|
| **Cookie** | **Use** | Readable by the server before rendering. Makes pages dynamic. Per browser, not per person |
| URL | Not now | Best for search and shared links; large route change with no current benefit |
| Local storage | No | The server cannot read it, so Khmer users would see English first |
| User profile | No | There is no preference store, sign-in is still a simulator or demo, and anonymous visitors need the cookie anyway |

Cookies ignore ports, so in local development the browser also sends this one to the API on port 8085. It holds only `en` or `km`, and the API ignores it.

## 7. Ordered implementation steps

Run `pnpm check` after every step. Each step is one reviewable change. Khmer stays off in production until step 7.3, so every earlier step can ship.

### Phase 1: Decisions and inventory

#### Step 1.1 Record decisions and terminology
- **Objective.** Settle the terms in section 5 before hundreds of strings use them.
- **Files.** `document/10-thesis-outline-and-evidence-log.md` (decision row "Website interface language"); `document/17-khmer-interface-glossary.md`.
- **Status.** Written. Every glossary term is still pending: the documentation lead must name the reviewer and approve the "Decide first" terms.
- **Do.** Confirm the reviewer, the glossary, the decision to use a cookie, and whether browser detection should apply at launch.
- **Depends on.** Nothing.
- **Accept.** Each term in section 5 has one approved Khmer form or a named owner.
- **Risks.** Starting without this causes repeated retranslation. Rollback: documentation only.

#### Step 1.2 Add the hard-coded text scan
- **Objective.** Measure progress and stop new hard-coded English.
- **Files.** `web/i18n/hardcoded.test.ts`, `apps/web/hardcoded-baseline.json`.
- **Do.** Use the installed `typescript` package to parse each non-test `.ts`/`.tsx` file. Report JSX text, `aria-label`, `title`, `placeholder`, `alt`, `label`, and sentence-like literals. Compare the count per file with the baseline: fail if it rises, and require lowering the baseline when it falls. Allow exceptions only with a written reason.
- **Status.** Done. The baseline is 1,362 findings in 84 files. The test failed as intended when a sentence was added to `not-found.tsx`, when a new file held text, and when text was removed without lowering the baseline.
- **Depends on.** Nothing.
- **Accept.** Passes on the current code; fails when an English sentence is added to `not-found.tsx`.
- **Risks.** False positives such as class names and code samples: add to the exception list. The scan compares counts, so replacing one English sentence with another in the same file passes. Rollback: delete the test.

### Phase 2: Foundation and persistence

#### Step 2.1 Install and configure `next-intl`
- **Objective.** Make messages available with no visible change.
- **Files.** `apps/web/package.json`, `pnpm-lock.yaml`, `next.config.ts`, `web/i18n/{config,messages,request}.ts`, `web/global.d.ts`, `messages/en/shell.json`, `messages/km/shell.json`.
- **Do.** Pin the exact version, as the repository does. Wrap the config. Load messages with the English merge.
- **Depends on.** 1.1 for the cookie decision.
- **Accept.** `pnpm check` passes; an unknown key fails type checking; CI installs with `--frozen-lockfile`.
- **Status.** Done. A temporary page showed server text, client text, Khmer and the English fallback in `next dev` and in a production build, with the custom Turbopack `root` **[C]**. A misspelled key failed type checking. No page uses the messages yet, so the website and its prerendered pages are unchanged.
- **Risks.** `next-intl` brings `@swc/core` and `@parcel/watcher`, whose install scripts pnpm blocks with an error. `pnpm-workspace.yaml` denies both, because their prebuilt files work without the scripts. Rollback: revert the commit.

#### Step 2.2 Resolve the locale on the server
- **Objective.** Correct language in the first HTML.
- **Files.** `web/i18n/resolve.ts`, `resolve.test.ts`, `request.ts`; `web/app/layout.tsx`; `apps/web/.env.example`.
- **Do.** Add `resolveLocale()`. Make `RootLayout` async and set `<html lang={await getLocale()}>`. Add `NEXT_PUBLIC_KHMERCANVAS_KHMER_UI` (default off, fixed at build time like the other website settings) and document it. Render `NextIntlClientProvider` with the selected namespaces. **Land step 2.4 first or in the same change.**
- **Depends on.** 2.1.
- **Accept.** Unit tests cover: setting off; each cookie value; invalid cookie; `km-KH`; `en;q=0.9,km;q=0.8`; `fr`; empty header; `q=0`. `curl` with a Khmer cookie returns `<html lang="km">`.
- **Status.** Done. The "setting off" case was checked over HTTP, not in a unit test. With Khmer off, the build's route list is identical to before. With Khmer on, about 145 prerendered pages render on every visit. Measured on 2026-12-30 with a production build on one development Mac, 150 requests per page, median time and requests per second for one server process:

  | Page | Before | Khmer off | Khmer on |
  |---|---|---|---|
  | `/` | 10.8 ms, 324/s | 11.5 ms, 325/s | 19.4 ms, 96/s |
  | `/docs` | 2.6 ms, 1353/s | 2.8 ms, 1299/s | 5.2 ms, 359/s |
  | `/docs/reference` | 1.3 ms, 1751/s | 1.4 ms, 1778/s | 3.3 ms, 445/s |
  | `/docs/studies` | 2.4 ms, 928/s | 2.5 ms, 895/s | 5.9 ms, 217/s |
  | One study page | 3.3 ms, 1110/s | 3.6 ms, 1061/s | 5.3 ms, 412/s |
  | `/studio` | 0.5 ms, 3254/s | 0.6 ms, 3398/s | 1.5 ms, 908/s |
  | `/catalog` (always dynamic) | 2.6 ms, 600/s | 2.7 ms, 557/s | 2.5 ms, 565/s |

  The added time is small. These numbers leave out the larger effect on Vercel: a prerendered page comes from a cache near the visitor, but a dynamic one always comes from the Singapore server. Visitors in Cambodia are close to it; distant visitors will notice it more. Measure that on a preview deployment before step 7.3.
- **Risks.** If a preview deployment is too slow, choose `/[locale]` URLs before most text is migrated (step 4.1). Rollback: turn the setting off and rebuild, or revert.

#### Step 2.3 Add key and argument checks
- **Objective.** Catch missing or broken translations in CI.
- **Files.** `web/i18n/messages.test.ts`, `messages/review-status.json`.
- **Do.** Check: Khmer has no key that English lacks; argument and tag names match; every message parses as ICU; every `REVISION_STATUSES`, event, kind, role, claim kind, claim verdict and `ApiErrorCode` value has a key. Report missing Khmer keys as a percentage per namespace. Make missing keys fail once a file is marked `reviewed`.
- **Depends on.** 2.1.
- **Accept.** Removing a key, renaming `{count}`, or adding a status without a key each fails with a clear message.
- **Status.** Done, with `@formatjs/icu-messageformat-parser`, the parser next-intl already uses. The `workflow` and `errors` files were added now, because the checks need them. Until step 4.1 the test also compares them with the labels in code. A missing error code fails type checking; the other cases fail the test. Each was tried.
- **Risks.** Checks cannot judge the quality of a translation. Rollback: delete the test.

#### Step 2.4 Make the Khmer CSS safe for whole pages
- **Objective.** Keep code monospaced and headings readable when `<html lang="km">`.
- **Files.** `design/tokens.css`; `CodeBlock.tsx`, `Code.tsx`, `CodeTabs.tsx`, `LiveExample.tsx`.
- **Do.** Keep code in Geist Mono with `:lang(km)` rules, and set `lang="en"` on code. Khmer headings use Kantumruy Pro; only `.khmer-title` uses Moul.
- **Status.** Done. Checked in the browser on `/docs/borders` with `lang="km"`: every code element is Geist Mono, headings are Kantumruy Pro, and marks are not clipped. The design lead has still to confirm the heading typeface.
- **Depends on.** Nothing; must precede 2.2 being used with Khmer.
- **Accept.** With `lang="km"` set in dev tools, computed `font-family` on code is Geist Mono; Khmer headings do not clip marks above or below. English pages are unchanged.
- **Risks.** Affects shared design rules: coordinate with the design lead. Rollback: revert the CSS.

### Phase 3: Switcher and pilot

#### Step 3.1 Build the switcher
- **Objective.** Let people change and keep their language.
- **Files.** `web/i18n/actions.ts`, `web/components/LanguageSwitch.tsx`, `LanguagePreview.tsx`, `SiteNav.tsx`, `layout.tsx`.
- **Do.** Follow section 6. Render nothing when the setting is off. Temporarily let the old `useLabel()` read next-intl's `useLocale()`, so existing labels follow the new switch until they are migrated.
- **Depends on.** 2.2.
- **Accept.** Every row in section 6 works. Type unsaved text in `/studio/designer/new`, switch twice, and the text is still there.
- **Status.** Done. Checked in the browser: unsaved Studio text, form step, address, query and keyboard focus survive a switch; a reload keeps the choice; a second tab follows; an offline attempt shows a message and can be repeated; the phone menu stays open. Not checked: signing in and out, screen readers, Safari and Firefox.
- **Risks.** Most text is still English when Khmer is chosen, until phases 3 and 4 move it. Rollback: setting off.

#### Step 3.2 Pilot: header, footer and `/catalog`
- **Objective.** Prove server text, client text, plurals, links, metadata and an API failure on one real screen.
- **Files.** `layout.tsx`, `SiteNav.tsx`, `ThemeToggle.tsx`, `catalog/page.tsx`, `CatalogControls.tsx`, `loading.tsx`, `CatalogList.tsx`, `Pagination.tsx`, `Wall.tsx`, `PublicApiError.tsx`; `shell`, `catalog` and `errors` messages.
- **Do.** Replace `metadata` with `generateMetadata`. Remove `plural()`. In `Pagination`, replace `noun` with a message key; Studio lists share it, so keep the old property until step 4.3. In `CatalogList`, use complete messages for each kind and review state, including the demo wording. Give `PublicApiError` a message key instead of `what`. Show translated text by `ApiError.code` and keep the English message under technical details with `lang="en"`. Mark `entry.nameEn` as `lang="en"`.
- **Depends on.** 3.1, 2.3.
- **Accept.** No English on `/catalog` in Khmer except section 4 exceptions. `?q=…&category=icon&page=1` survives a switch. With the API stopped, the alert is Khmer. The baseline drops for each file.
- **Status.** Done, except the team's review. All English on `/catalog` in Khmer comes from asset records.
- **Risks.** Counts and filters could change by accident: `catalog.test.ts` must pass unchanged. Rollback: revert; the foundation stays.

**Stop here for review.** The documentation lead reviews the pilot on screen and the team confirms the pattern before expanding it.

### Phase 4: Application-wide migration

Use the same routine for each step: move text to messages, draft Khmer, lower the baseline, check both languages.

#### Step 4.1 Make shared helpers return keys
- **Objective.** Remove English from modules that cannot translate.
- **Files.** `web/lib/workflow/{model,studio,write,importArtwork}.ts`, `web/lib/{catalog,claims,drawing-view,errors,export,pagination}.ts`, `web/i18n/format.ts`, and their tests.
- **Do.** `submissionIssues()` returns field codes (`REQUIRED`, `INVALID_FORMAT`, `RESERVED`). `describeFailure()`, `checkPngSize()` and `conversionDisagreement()` return a key and values. Remove the label maps. Move `formatTime` and `formatBytes` to `format.ts` with a `locale` argument, `hourCycle: "h23"`, and today's time zones.
- **Depends on.** 3.2.
- **Accept.** Tests assert codes, not sentences. English screens read exactly as before. Fixed-date tests pass for `en` and `km`.
- **Status.** Done together with 4.3 to 4.5, because every Studio screen uses the shared helpers.
- **Risks.** Many callers change together: do one module per commit. Rollback: per commit.

#### Step 4.2 Public pages
- **Files.** `web/app/page.tsx`, `HomeStory.tsx`, `InUse.tsx`, `ArtworkDrawing.tsx`, `assets/[id]/*`, `QuickPreview.tsx`, `ColorPresets.tsx`, `CopyButton.tsx`, `ClaimText.tsx`, `not-found.tsx`, `error.tsx`.
- **Objective and work.** Complete the visitor experience. Keep the notice that studies are AI-drawn and unreviewed equally clear in Khmer. Do not translate code snippets or exported file contents.
- **Depends on.** 4.1.
- **Accept.** Browse, customize, copy and export work in both languages. Exported SVG is identical in both languages.
- **Status.** Done. Exported SVG and copied code are identical in both languages. The unreviewed notice still needs the documentation lead's approval.
- **Risks.** A softened "not reviewed" notice would mislead visitors: the documentation lead signs off that wording. Rollback: per page.

#### Step 4.3 Studio shell and shared parts
- **Files.** `StudioGate.tsx`, `StudioNav.tsx`, `StudioHome.tsx`, `workflow/parts.tsx`, `studio/layout.tsx`, Studio page metadata.
- **Objective and work.** Every Studio screen depends on these. Add the nested provider. Replace `noun`, `what` and `Untitled …` fragments with whole messages. Store keys in `SourceEvidence` state.
- **Depends on.** 4.1.
- **Accept.** Sign-in, ended session, wrong role, API down and stale notices all switch language while visible.
- **Status.** Done.
- **Risks.** Changing the `key` on `Session.Provider` would remount forms: leave it alone. Rollback: per file.

#### Step 4.4 Designer screens
- **Files.** `DesignerScreens.tsx`, `ArtworkImport.tsx`, `ClaimsEditor.tsx`, `SvgGuide.tsx`, `TextField.tsx`.
- **Objective and work.** The largest and riskiest screen group. Split into four commits: list, form, claims, import. Change `Message.text` and `Attempt.failure` to a key and values. Translate the `window.confirm` text.
- **Depends on.** 4.3.
- **Accept.** Create, save, recover, submit, refuse and stale flows pass in both languages. Switching during an upload does not cancel it. API payloads are identical in both languages.
- **Status.** Done in one commit instead of four, for the reason in 4.1. Request bodies are identical in both languages.
- **Risks.** Losing unsaved work: test `recovery.ts` behavior by hand. Rollback: per commit.

#### Step 4.5 Review, cultural review, publish and team screens
- **Files.** `ReviewScreens.tsx`, `CulturalReviewScreens.tsx`, `PublishScreens.tsx`, `TeamMembers.tsx`.
- **Objective and work.** Finish the roles. Keep technical approval and cultural review clearly different in Khmer.
- **Depends on.** 4.3.
- **Accept.** One submission goes from draft through technical and cultural review to published entirely in Khmer, on a normal and a demo website.
- **Status.** Done. One submission went from import to published in Khmer in simulator mode. The demo website was not tested.
- **Risks.** An ambiguous approval button could cause a wrong decision: these strings need explicit reviewer sign-off. Rollback: per file.

#### Step 4.6 Delete the prototype
- **Files.** Delete `LanguagePreview.tsx`; update the Language note in `apps/web/README.md`.
- **Objective.** One translation system.
- **Depends on.** 4.2 to 4.5.
- **Accept.** `grep -r LanguagePreview apps/web/src` finds nothing.
- **Status.** Done.
- **Risks.** None beyond missed imports, which type checking finds. Rollback: revert.

### Phase 5: API messages and dynamic content

#### Step 5.1 Translate by existing codes
- **Objective.** Cover most API failures with no API change.
- **Files.** New `web/lib/describeApiError.ts` and test; `errors.json`; `svgImport.json`; `IssueItem` in `ArtworkImport.tsx`.
- **Do.** Map all 17 client codes. Map the 30 importer codes to Khmer `message` and `fix`. In Khmer, show the original English finding below the translation, because one code can cover several specific messages. In English, keep today's specific text.
- **Depends on.** 4.1. No package change is needed.
- **Accept.** A test proves every code has both messages. An unknown code shows a general translated message plus the English detail.
- **Status.** Done, with `ApiErrorText` and `ImportFinding` instead of one `describeApiError.ts`.
- **Risks.** A general Khmer message can be less precise: the English detail stays visible. Rollback: per message file.

#### Step 5.2 Add field error codes to the API
- **Objective.** Let the website translate field problems that only the server can find, such as a taken ID.
- **Files.** `ApiError.java`, `ApiException.java`, new `FieldErrorCode.java`, `GlobalExceptionHandler.java`, `DraftFieldsValidator.java`, `ApplicationServiceImpl.java`, `StudioMembers.java`, `ArtworkVerifier.java`, `PublicationService.java`; `errorFrom()` and `ApiError` in `client.ts`; `apps/api/README.md`.
- **Do.** Add an **optional** `fieldErrorCodes: { "id": "TAKEN" }` beside `fieldErrors`. Keep `code`, `message` and `fieldErrors` exactly as they are. Start with `REQUIRED`, `TOO_LONG`, `TOO_SHORT`, `INVALID_FORMAT`, `CONTROL_CHARACTERS`, `TAKEN`, `RESERVED`, `ARTWORK_INVALID`. Do not localize in Spring or read `Accept-Language` there.
- **Depends on.** 5.1.
- **Accept.** Existing API tests pass without editing their assertions. New tests check the codes. The website works with an API that does not send the field.
- **Status.** Done. `./mvnw verify` passes with no changed assertion, and the website still works without the new field.
- **Risks.** `RequestSizeLimitFilter` writes JSON by hand; it has no field errors, so leave it. Rollback: the website falls back to the English field text.

### Phase 6: Typography, accessibility and layout

#### Step 6.1 Khmer layout pass
- **Objective.** Readable Khmer at every size.
- **Files.** `web/components/ui.ts`, `globals.css`, affected screens.
- **Do.** Check at 360 and 1280 px, the sizes `globals.css` names. Look at `whitespace-nowrap` in `BUTTON_BASE`, `BADGE_BASE` and table headers, the smallest text role (`text-caption`) in Khmer, the header row at 640 to 768 px, and `text-wrap: balance`. Prefer allowing wraps over shrinking text. Kantumruy Pro and Moul are already self-hosted.
- **Depends on.** Phase 4.
- **Accept.** No clipped marks, overlap or horizontal page scroll in current Chrome, Safari and Firefox.
- **Status.** Done in Chrome at 360, 700 and 1280 px. Safari and Firefox were not available. Nothing needed smaller text.
- **Risks.** Browsers find Khmer word breaks with their own dictionaries and may differ. Add a zero-width space only to fix a confirmed bad break, and note it in the glossary. Rollback: per rule.

#### Step 6.2 Accessibility pass
- **Objective.** Equal access in both languages.
- **Files.** Any screen with mixed-language text.
- **Do.** Check `lang` on English names inside Khmer pages and Khmer names inside English pages. Check that every `aria-label` is translated. Test with a screen reader that has a Khmer voice **[A: availability varies by system]**.
- **Depends on.** Phase 4.
- **Accept.** The switch works by keyboard only, focus stays on the pressed button, and the state is announced.
- **Status.** Done for labels, language marks and control names. Not tested with a screen reader.
- **Risks.** If no Khmer voice is available, record the gap instead of claiming a pass. Rollback: not applicable.

#### Step 6.3 Documentation pages
- **Objective.** Translate the documentation last: it has the smallest Khmer audience. Start with `/docs` and `/docs/khmer-text`; `/docs/reference` can wait.
- **Files.** `web/app/docs/**`, `LiveExample.tsx`, `lib/live-example.ts`, `docs.json`, `liveExample.json`.
- **Do.** Translate explanations. Keep section `id`s, symbols, types and code unchanged. If the team defers it, show a translated notice and wrap the content in `lang="en"`.
- **Depends on.** 2.4.
- **Accept.** Every `#anchor` still works. A developer and a Khmer reviewer both approve.
- **Status.** Done for every page, including `/docs/reference`. Khmer and developer approval are open.
- **Risks.** Mistranslated technical rules. Rollback: English fallback for the namespace.

### Phase 7: Testing, rollout and maintenance

#### Step 7.1 Run the test matrix
- **Objective.** Evidence before release. **Files.** A results record in `document/`.
- **Do.** Complete section 8 in both languages. **Depends on.** Phases 4 to 6.
- **Accept.** Every row passes or has a recorded exception.
- **Status.** Done. See [document 18](18-khmer-interface-test-record.md) for results and exceptions.
- **Risks.** There is no browser test suite. A manual run is enough for this release; adding Playwright is a separate team decision.

#### Step 7.2 Khmer sign-off
- **Objective.** Meet document 10's condition. **Files.** `messages/review-status.json`.
- **Do.** The reviewer approves each namespace on screen. **Depends on.** 7.1.
- **Accept.** Every in-scope namespace is `reviewed` with current hashes and no missing keys.
- **Status.** Waiting for a reviewer. Every file is a draft.
- **Risks.** Reviewer availability is the likeliest delay: start reviews with the pilot.

#### Step 7.3 Turn Khmer on
- **Objective.** Release. **Files.** Deployment setting, `CONTRIBUTING.md`, READMEs.
- **Do.** Enable in a preview environment, then production. Add contributor rules: every new string needs an English key, a Khmer draft and review.
- **Depends on.** 7.2.
- **Accept.** A fresh Khmer browser sees Khmer; an English browser sees no change.
- **Status.** Waiting for 7.2. The contributor rules are written; the setting stays off.
- **Rollback.** Turn `NEXT_PUBLIC_KHMERCANVAS_KHMER_UI` off and rebuild. Saved cookies are then ignored, and no data needs changing.

## 8. Test matrix and acceptance criteria

Run each row in English and Khmer. "Unit" means Vitest in CI.

| Scenario | Expected | How |
|---|---|---|
| Switch on `/`, `/catalog`, `/assets/{id}`, `/docs`, one study page, `/studio`, designer, review, cultural review, publish and team routes, and a 404 | All text changes; URL does not | Manual |
| Refresh, new tab, restart browser | Choice kept | Manual |
| Two open tabs, switch in one | The other follows | Manual |
| Sign in and out in simulator and demo mode | Language unchanged | Manual |
| Deep link with filters or `?color=` | Preserved | Manual |
| First visit with `km`, `en`, `fr` browser | Khmer, English, English | Unit and `curl` |
| Cookie `xx` | Ignored | Unit |
| Missing Khmer key | English text shown | Unit |
| Setting off with a Khmer cookie | English, no switch | Unit and manual |
| JavaScript disabled, Khmer cookie | Khmer HTML | `curl` |
| Hydration | No console warning in development | Browser console |
| Empty submission, taken ID, short review reason | Translated field errors, focus unchanged | Manual, API tests |
| API stopped; `STALE`; expired session | Translated text and English detail | Manual, unit per code |
| Switch while a message, dialog or upload is active | Text changes; work continues | Manual |
| SVG with text, stroke or curves | Khmer finding and fix | Manual, unit per code |
| 0, 1 and 2 results | Correct English plural; one Khmer form | Unit |
| Dates and numbers | Latin digits, 24-hour time, same instant | Unit |
| Longest Khmer labels at 360, 640 and 1280 px, light and dark | No clipping or page scroll | Manual |
| Keyboard and screen reader | Operable; correct language announced | Manual |
| Existing behavior | `pnpm check` and `./mvnw verify` pass | CI |
| API payloads and exported files | Identical in both languages | Compare requests and files |
| New hard-coded English or a missing key | CI fails | Unit |

### Measuring coverage

Report two numbers, not "everything is translated":

- **Extraction** = 1 − (remaining scan findings that are not approved exceptions ÷ the baseline from step 1.2). Target 100%.
- **Translation** = reviewed Khmer keys ÷ English keys in scope. Target 100%.

The scan cannot see text from the API, the database or unusual string building. A person must therefore also walk every route and state in Khmer and log any English found.

## 9. Risks, open decisions and rollout

### Risks

| Risk | Effect | Response |
|---|---|---|
| About 145 prerendered pages become dynamic | Slower first response, more server work and hosting cost | Measure in 2.2. Choose `/[locale]` there if it matters |
| Khmer quality or cultural wording | Loss of trust | Release only reviewed files |
| Unsaved Studio work lost during a switch | Lost effort | Explicit test in 3.1 and 4.4 |
| English edits make Khmer outdated | Wrong information | Hash check in `review-status.json` |
| Large refactor of `DesignerScreens.tsx` | Regressions, conflicts | Four commits; no unrelated cleanup |
| The website changes quickly: 33 commits landed on `main` around the time of this plan | Translated text goes stale; merge conflicts | Short branches; re-check a screen's files before each step |
| Client payload grows | Slower Studio start | Pass only needed namespaces; compare payload before and after |

### Open decisions

| Decision | Owner | Recommendation |
|---|---|---|
| Who reviews Khmer? | Documentation lead | Name one person before phase 3 |
| Detect browser language at launch? | Team | Yes, once Khmer is reviewed. Otherwise use cookie only |
| "Catalog", "asset" and other terms | Documentation lead | Decide in 1.1 |
| Translate `/docs` in the first release? | Team | Defer if review time is short |
| Khmer asset summaries (`summaryKm`) | Product and API | Separate project |
| Latin or Khmer digits | Documentation lead | Latin: matches platform defaults and technical values |

**When to move to `/[locale]` URLs:** before Khmer is switched on, if search engines should list the Khmer pages (the public pages can be indexed since 2026-12-30, and a cookie gives them only the English ones), when people need to share a link in a fixed language, or when response time measurements require static pages. Messages and components carry over.

### Rollout

1. Foundation merged, setting off.
2. Pilot in a preview environment for the documentation lead.
3. Public pages, then Studio, in preview.
4. Full sign-off, then production.

### Not verified for this plan

- Khmer line breaking was checked only with Node's word segmenter, not in browsers.
- The next-intl pages read do not discuss static rendering; that conclusion comes from the Next.js documentation.
- The live website and Studio screens were not opened in a browser.
- Khmer text in this document has not been reviewed by a fluent speaker.

## 10. Definition of done and checklist

Done means all of these are true:

- [ ] Both coverage numbers in section 8 are 100%, with exceptions listed. Extraction is; reviewed Khmer is 0%.
- [ ] Every in-scope Khmer file is `reviewed` with a current hash.
- [x] Every matrix row passes in both languages, or its exception is recorded.
- [x] `pnpm check` and the API tests pass.
- [x] English users see no change except the language switch and the wording listed in document 18.
- [x] No API field was removed or changed; the only addition is optional.
- [x] Contributor instructions explain how to add a string.

Implementation order:

1. [ ] **P0** 1.1 Decisions and glossary (written; terms await approval)
2. [x] **P0** 1.2 Hard-coded text scan
3. [x] **P0** 2.1 `next-intl` setup
4. [x] **P0** 2.4 Khmer CSS fix
5. [x] **P0** 2.2 Server locale
6. [x] **P0** 2.3 Message checks
7. [x] **P0** 3.1 Switcher
8. [ ] **P0** 3.2 Catalog pilot (done), then team review (open)
9. [x] **P1** 4.1 Shared helpers
10. [x] **P1** 4.2 Public pages
11. [x] **P1** 4.3 Studio shell
12. [x] **P1** 4.4 Designer
13. [x] **P1** 4.5 Reviews, publisher, team
14. [x] **P1** 4.6 Remove prototype
15. [x] **P1** 5.1 Translate by code
16. [x] **P2** 5.2 API field codes
17. [x] **P1** 6.1 and 6.2 Layout and accessibility
18. [x] **P3** 6.3 Documentation pages
19. [ ] **P0 for release** 7.1 to 7.3 Test (done), sign off (open), enable (open)
