# KhmerCanvas — Khmer interface glossary

**Status** — Draft, started 2026-12-30. No term here is approved yet. The Khmer drafts come from the website's development preview or from engineering, and none has been checked by a fluent reviewer. The [interface translation plan](I18N_MASTER_PLAN.md) explains how the terms will be used.

Use one Khmer term for each concept across the whole interface. This glossary covers interface wording only. Names of motifs and artwork follow [document 06](06-asset-and-cultural-documentation-guide.md).

## How to approve a term

1. The documentation lead confirms the reviewer: a fluent Khmer speaker who understands the product.
2. The reviewer chooses or corrects the Khmer term, ideally after seeing it on screen.
3. Record the final term in "Approved term", with the reviewer and date.
4. To change an approved term later, keep the old one in the notes with the reason, then update every message that uses it.

## Decide first

These terms appear on many screens or carry meaning that is easy to get wrong. Decide them before the catalog pilot (plan step 3.2).

| Concept | Meaning in the product | Khmer draft | Question for the reviewer | Owner | Approved term |
| --- | --- | --- | --- | --- | --- |
| Catalog | The public list of icons, borders, patterns and loaders | បណ្ណាល័យ | This also means "library", and the product has a JavaScript library. Is កាតាឡុក clearer? | Documentation lead | Pending |
| Library | The `kbach-khmer` JavaScript package | បណ្ណាល័យកូដ | Which term cannot be confused with the catalog? | Documentation lead | Pending |
| Asset | One icon, border, pattern or loader, with its records | ធាតុរចនា | This reads as "design element". Does it suit both icons and borders? | Documentation lead | Pending |
| Border | An asset that repeats along a line | ស៊ុម | Does this suggest a full picture frame instead of a repeating strip? | Documentation and design leads | Pending |
| Pattern | An asset that repeats sideways and downwards, to fill an area | ក្បាច់ផ្ទៃ | The draft says "surface ornament". Does it say that the drawing repeats, and is it clearly different from ក្បាច់ for ornament in general? | Documentation and design leads | Pending |
| Loader | A loading animation, which can also show progress | ចលនាកំពុងផ្ទុក | The draft says "loading movement". Is there a shorter word people use? | Documentation lead | Pending |
| Motif | The repeating unit of a border or pattern | ផ្នែកដដែលៗ | The draft says "repeating part" and keeps ក្បាច់ for real ornament. Is that clear to designers? | Documentation lead | Pending |
| Submission | An asset sent through the Studio workflow | សំណើ | Needs a noun that also works for an unfinished draft | Documentation lead | Pending |
| Revision | A numbered version of one submission | កំណែ | Must differ from "review" and from a software version | Documentation lead | Pending |
| Technical review | A reviewer's check of the drawing and its records | ការពិនិត្យ; approval is អនុម័តផ្នែកបច្ចេកទេស | Must be clearly different from cultural review. Should every use say "technical"? | Documentation lead | Pending |
| Cultural review | The separate decision on Khmer cultural content that publication requires | ការពិនិត្យផ្នែកវប្បធម៌ | Must never sound as if technical approval includes it | Documentation lead | Pending |
| Culturally verified | The asset passed cultural review | បានផ្ទៀងផ្ទាត់ផ្នែកវប្បធម៌ | Does it say that culture was checked, and not only the file? | Documentation lead | Pending |
| Cultural claim | One sourced statement about an asset's name, meaning or use, reviewed on its own | សេចក្តីអះអាង | Must sound like a statement to check, not a fact or a complaint | Documentation lead | Pending |
| Study | An AI-drawn drawing that no specialist has reviewed | គំនូរសាកល្បង | Must not suggest research or approval | Documentation lead | Pending |
| Publish | Make an approved revision public | ផ្សព្វផ្សាយ | Compare បោះពុម្ពផ្សាយ | Documentation lead | Pending |
| Studio | The contributor area of the website | ស្ទូឌីយោ | Keep the borrowed word, or describe the area? | Documentation lead | Pending |

## Workflow status

The API value never changes. Only the displayed text is translated.

| API value | English text | Khmer draft | Approved term |
| --- | --- | --- | --- |
| `draft` | Draft | សេចក្តីព្រាង | Pending |
| `submitted` | Awaiting review | រង់ចាំការពិនិត្យ | Pending |
| `changes-requested` | Changes requested | បានស្នើឱ្យកែប្រែ | Pending |
| `approved` | Approved, not published | បានអនុម័ត មិនទាន់ផ្សព្វផ្សាយ | Pending |
| `approved`, no cultural decision yet | Awaiting cultural review | រង់ចាំការពិនិត្យផ្នែកវប្បធម៌ | Pending |
| `approved`, culturally approved | Ready to publish | រួចរាល់សម្រាប់ផ្សព្វផ្សាយ | Pending |
| `published` | Published | បានផ្សព្វផ្សាយ | Pending |
| `superseded` | Superseded | ត្រូវបានជំនួស | Pending |

## Roles

| API value | English text | Khmer draft | Approved term |
| --- | --- | --- | --- |
| `DESIGNER` | Designer | អ្នករចនា | Pending |
| `REVIEWER` | Reviewer | អ្នកពិនិត្យ | Pending |
| `CULTURAL_REVIEWER` | Cultural reviewer | អ្នកពិនិត្យផ្នែកវប្បធម៌ | Pending |
| `PUBLISHER` | Publisher | អ្នកផ្សព្វផ្សាយ | Pending |
| `ADMIN` | Administrator | អ្នកគ្រប់គ្រង | Pending |

## Common interface words

| English text | Khmer draft | Approved term |
| --- | --- | --- |
| Docs | ឯកសារ | Pending |
| Icons | រូបតំណាង | Pending |
| Filters | តម្រង | Pending |
| Clear filters | សម្អាតតម្រង | Pending |
| Customize | កែសម្រួល | Pending |
| Download | ទាញយក | Pending |
| Reuse terms | លក្ខខណ្ឌប្រើប្រាស់ឡើងវិញ | Pending |
| Reset | កំណត់ឡើងវិញ | Pending |
| Color | ពណ៌ | Pending |
| Size | ទំហំ | Pending |
| Background | ផ្ទៃខាងក្រោយ | Pending |
| Language | ភាសា | Pending |
| Try again | ព្យាយាមម្តងទៀត | Pending |
| Previous page | ទំព័រមុន | Pending |
| Next page | ទំព័របន្ទាប់ | Pending |
| Sign out | ចាកចេញ | Pending |

The files in `apps/web/messages/km/` hold a draft for every message. Review each file with its screen open.

## Keep unchanged

- Brand names: KhmerCanvas, Kbach Khmer and MEAKEA. No Khmer-script form has been approved (document 10).
- Asset IDs, checksums, color codes, version numbers and code, including the package name `kbach-khmer`.
- File formats and technical names: SVG, PNG, CSS, API and JavaScript.
- Text people enter: asset names, credits, notes and reviewer comments. Never translate these automatically.

## Writing style

- Write complete sentences. Do not assemble a sentence from separately translated words.
- Use a polite, direct tone. Use សូម for instructions where it sounds natural.
- Use spaces between phrases, not between every word.
- Use Latin digits, as the interface does now. The documentation lead can change this before release.
