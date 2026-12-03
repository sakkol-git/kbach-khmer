# Kbach Khmer — First-release scope and success criteria

**Decision draft for the team and thesis supervisor.** This document proposes the scope of the first public release. The collection target, pilot page, and evaluation arrangements still need agreement.

## Release goal

A designer can find a Khmer ornament, check its source and reuse terms, adapt it, and export a usable file. A developer can use the same approved artwork in a responsive interface through a small React package. The first demonstration follows one border from its artist’s drawing to a YAD page prototype.

## Agree on the collection through the pilot

Start with one original or permission-cleared border. Take it through drawing, bilingual documentation, cultural review, export, and integration. Record the hours and revisions for each step. Use that evidence, the thesis deadline, and reviewer availability to agree on the final asset count and categories.

The proposal’s planning range is **25–40 distinct assets**. Suggested categories are standalone ornaments, borders, corners, and textile patterns. Color and size variants count as one asset. Record the agreed count, category list, and pilot page here after the pilot. Every published asset must meet the same documentation and review criteria.

## What the team will build and how to accept it

| Deliverable | Acceptance check | Evidence to keep |
| --- | --- | --- |
| Reviewed collection | The catalog contains the agreed count across the agreed categories. Every entry has a Khmer and English name, category, creator, source, reuse terms, and a review record. Any claim about meaning or customary use has a recorded source and reviewer. | Asset inventory, source or permission records, and dated review decisions. |
| Bilingual discovery | For every asset, searching its recorded Khmer or English name returns the entry. Selecting a category shows its assets. A search with no matches gives a clear result and the user can clear it. Each detail page shows a preview, both names, creator, source, and reuse terms. | Catalog check against the inventory and a walkthrough in both languages. |
| Customization and export | Every asset supports color and size changes. Repeatable borders and patterns also support changing repeat scale. For each supported asset type, change the applicable settings and export both SVG and PNG. Open each file independently and check its dimensions, color, and appearance against the preview. Copied CSS for a repeatable asset reproduces the preview in a plain web page using the documented asset reference. | Export samples and a rendered CSS example. |
| Developer package | A developer can follow the published instructions in a fresh React project, import a standalone ornament, and render a border or divider from the approved collection. Changing a documented color or size option updates the result. The consuming project builds successfully. | Install instructions, example imports, and a recorded clean build using the release package. |
| Two working examples | A YAD page prototype uses the pilot border. A second, independent layout demonstrates another use, such as a repeating panel background. At proposed test widths of 360 and 1280 pixels, both examples preserve motif proportions and repeat cleanly without visible gaps or horizontal page overflow. | Runnable examples and screenshots at both widths. |
| Accessible catalog workflow | Using a keyboard, a reviewer can search, filter, open an entry, change settings, and download a file. Focus is visible, controls have accessible names, and the selected color is also available as a text value. A screen-reader check identifies each result and its export controls. | Recorded keyboard and screen-reader walkthrough with issues and resolutions. |
| Reusable public release | A reader can obtain the catalog source, approved SVG files, and versioned React package from the documented public locations. The release identifies the code license and the reuse terms for each artwork. A contributor can follow the instructions to add a sample entry and run validation. Validation flags a missing required field, duplicate asset identifier, missing SVG, or invalid SVG. | Release links, license information, contributor instructions, and validation results. |

## How to judge the thesis outcome

Agree on participant numbers, recruitment, and any university approvals with the supervisor before testing. Give designers equivalent tasks to find, adapt, and export a border with Kbach Khmer and with their usual tools. Give developers equivalent tasks to integrate a border at two widths. Define success before each session using the observable results above. Record completion, time, errors, and feedback for each workflow.

Report what participants completed, where they needed help, and what changed between workflows. Cultural reviewers assess naming, visual fidelity, and contextual descriptions. Keep their corrections alongside the relevant asset records. Completing the evaluation requires reporting the observed results, including outcomes where the toolkit offered little or no improvement.

## Deferred beyond the first release

A full UI component system, custom fonts, an online vector editor, user accounts, a marketplace, a functional icon set, and packages for additional frameworks are outside this release. The collection is curated through reviewed contributions.

## Release decision

The team can call the software release finished when the pilot decisions are recorded, the agreed inventory is complete, and every acceptance check passes against the same release version. Link the evidence beside each check. An asset with unresolved permission or cultural-review issues stays unpublished. If that changes the agreed count or category coverage, record a replacement or agree on a revised scope before sign-off.

The thesis evaluation is complete when the agreed sessions and cultural review are documented and their findings are reported. University submission and approval follow the department’s own requirements.
