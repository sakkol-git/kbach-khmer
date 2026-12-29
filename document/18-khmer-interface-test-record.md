# KhmerCanvas — Khmer interface test record

**Date** — 2026-12-30. This is step 7.1 of the [interface translation plan](I18N_MASTER_PLAN.md). It records what was tested, how, and what still needs a person.

**Result.** The interface works in English and Khmer from the public pages to a published submission. The Khmer text is an engineering draft. No fluent speaker has checked it, so Khmer stays off in production.

## Coverage

| Measure | Result |
| --- | --- |
| Extraction: hard-coded text moved to messages | 100%. The scan started at 1,362 findings in 84 files and now has none. The excepted files, with reasons, are in `apps/web/src/i18n/hardcoded.test.ts` |
| Khmer drafts | 1,193 of 1,193 messages in 12 files |
| Reviewed Khmer | 0 of 12 files. See "Before release" |

## How it was tested

- **Program.** `next dev` with Khmer on, the real API in simulator mode and a new, empty PostgreSQL database. All data was synthetic.
- **Comparison.** A build of `main` from before the translation ran beside it with the same API. Scripts read the visible text, labels and page titles of both. At the end, the finished English build was compared again on 153 addresses.
- **Browser.** Chrome 156 inside the Claude desktop app, on macOS.

## Matrix

"Pass" means the expected result in section 8 of the plan was seen in both languages, unless the note says otherwise.

| Scenario | Result | Note |
| --- | --- | --- |
| Every public, documentation and Studio route, and a 404 | Pass | 38 Studio pages across seven sign-in states and 17 public addresses. The only English left in Khmer is names, records, code and identifiers |
| English compared with the site before translation | Pass, with the changes below | |
| Refresh, second tab, deep links with filters or `?color=` | Pass | Second tab and refresh checked in step 3.1. A full browser restart was not tested |
| Sign in and out | Pass in simulator mode | Language unchanged. With the demo setting on, the public pages and sign-in screen were read in Khmer, but not with an API in demo mode |
| First visit with `km`, `en`, `fr`, and an unknown cookie | Pass | Khmer, English, English, and the cookie ignored |
| No JavaScript, Khmer cookie | Pass | The server sends Khmer HTML |
| Missing Khmer message, setting off | Pass | Unit tests, and the build with the setting off |
| Hydration | Pass | No warning, missing message or format error in the development log |
| One submission from import to published, in Khmer | Pass | Four roles, through the interface |
| Empty submission, incomplete decision, taken ID | Pass | Focus moves as before |
| API stopped, HTTP 500, lost connection during a save, expired session, out-of-date page | Pass | Khmer text with the API's English detail. The 500, lost connection and expired session were simulated in the browser |
| Language switched while a form has unsaved text or an error is shown | Pass | The text stays; the error changes language |
| SVG with a stroke, text or shapes outside the artboard; a file that is not XML; a file that is too large | Pass | |
| Dates | Pass, after a fix | Chrome has no Khmer month names, so the website now writes them itself |
| Khmer at 360, 700 and 1280 px | Pass on public pages; Studio at 375 and 1280 px | No sideways scroll, clipped marks or letter spacing. Light and dark were viewed on sample pages, not on every page |
| Names and language of text | Pass, after a fix | Every control has a name. English asset names in Khmer pages are marked `lang="en"` |
| API requests, exported files, copied code | Pass | Identical in both languages |
| `pnpm check` and `./mvnw verify` | Pass | |

## English wording that changed on purpose

- A status inside a sentence is quoted: *Revision 1 has the status “Published”*, not *Revision 1 is published*. Khmer cannot reuse a lowercase English fragment.
- Some API error text is split into paragraphs, and a failed conversion no longer repeats the API's sentence in its heading.
- A wrong access code now says "This code is not valid."
- `/docs` had a missing space in "contains 128 unreviewed".

## Not tested

- Safari, Firefox and real phones.
- A screen reader with a Khmer voice.
- The button of the file chooser: the browser writes it in its own language ("Choose File").
- An API in demo mode and the MEAKEA provider.

## Before release

1. The documentation lead names a fluent reviewer.
2. The reviewer settles the "Decide first" terms in [document 17](17-khmer-interface-glossary.md).
3. The reviewer reads each file in `apps/web/messages/km/` with its screen open, starting with the notices that studies are AI-drawn and unreviewed, and the approval buttons. Then its entry in `review-status.json` changes to `reviewed`.
4. Someone tests Safari, Firefox, a phone and a screen reader.
5. The team turns on `NEXT_PUBLIC_KHMERCANVAS_KHMER_UI` in a preview deployment, then in production.
