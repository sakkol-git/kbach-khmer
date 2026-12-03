# Kbach Khmer — First-release scope and success criteria

**Decision draft for the team and thesis supervisor.** This document proposes the scope of the first public release. The collection target, pilot page, and evaluation arrangements still need agreement.

## Release goal

A designer can find a Khmer ornament, check its source and reuse terms, adapt it, and export a usable file. A developer can use the same approved artwork in a responsive interface through a framework-independent JavaScript library. The first demonstration follows one border from its artist’s drawing to a YAD page prototype.

## Product responsibilities

The JavaScript library is the core product. The catalog and playground expose its capabilities, and the shared customization engine keeps library output and browser previews consistent. The backend manages team publishing through an API, database and file storage. Team administration accounts are included. Public visitor accounts and saved personal designs are deferred.

## Agree on the collection through the pilot

Start with one original or permission-cleared border. Take it through drawing, bilingual documentation, cultural review, export, and integration. Record the hours and revisions for each step. Use that evidence, the thesis deadline, and reviewer availability to agree on the final asset count and categories.

The proposal’s planning range is **25–40 distinct assets**. Suggested categories are standalone ornaments, borders, corners, and textile patterns. Color and size variants count as one asset. Record the agreed count, category list, and pilot page here after the pilot. Every published asset must meet the same documentation and review criteria.

## What the team will build and how to accept it

| Deliverable | Acceptance check | Evidence to keep |
| --- | --- | --- |
| Reviewed collection | The catalog contains the agreed count across the agreed categories. Every entry has a Khmer and English name, category, creator, source, reuse terms, and a review record. Any claim about meaning or customary use has a recorded source and reviewer. | Asset inventory, source or permission records, and dated review decisions. |
| Bilingual discovery | For every asset, searching its recorded Khmer or English name returns the entry. Selecting a category shows its assets. A search with no matches gives a clear result and the user can clear it. Each detail page shows a preview, both names, creator, source, and reuse terms. | Catalog check against the inventory and a walkthrough in both languages. |
| Customization and export | Every asset supports color and size changes. Repeatable borders and patterns also support changing repeat scale. For each supported asset type, change the applicable settings and export both SVG and PNG. Open each file independently and check its dimensions, color, and appearance against the preview. Copied CSS for a repeatable asset reproduces the preview in a plain web page using the documented asset reference. | Export samples and a rendered CSS example. |
| Core JavaScript library | A developer can follow the published instructions in a plain JavaScript project and a second framework integration, import a standalone ornament, and render a border or divider from the approved collection. Changing a documented color or size option updates the result. Both integrations build and render successfully using the same package version. Test unknown asset identifiers and invalid options and confirm clear errors. Bundled assets render while the catalog backend is unavailable. | Install instructions, example imports, and a recorded clean build using the release package. |
| Managed asset publishing | Authorized team members can upload, document, review and publish an asset. Unauthorized writes fail. Drafts stay out of the public API. Required metadata and SVG validation block invalid publication. Records persist after a server restart. A published package keeps its bundled asset version after later catalog edits. | API checks, publishing walkthrough and release manifest. |
| Cultural design guidance | Every documented principle or usage constraint has a source or review record. Defaults and examples follow the approved guidance for proportions, repetition and context. | Reviewer decisions and linked examples. |
| Shared customization engine | The playground and library produce equivalent SVG and CSS for the same asset version and settings. Invalid settings show clear errors. | Output comparison and failure-case checks. |
| Two working examples | A YAD page prototype uses the pilot border. A second integration in plain HTML or another frontend framework uses the same JavaScript library and demonstrates another use, such as a repeating panel background. At proposed test widths of 360 and 1280 pixels, both examples preserve motif proportions and repeat cleanly without visible gaps or horizontal page overflow. | Runnable examples and screenshots at both widths. |
| Accessible catalog workflow | Using a keyboard, a reviewer can search, filter, open an entry, change settings, and download a file. Focus is visible, controls have accessible names, and the selected color is also available as a text value. A screen-reader check identifies each result and its export controls. | Recorded keyboard and screen-reader walkthrough with issues and resolutions. |
| Reusable public release | A reader can obtain the catalog source, approved SVG files, and versioned JavaScript library from the documented public locations. The release identifies the code license and the reuse terms for each artwork. A contributor can follow the instructions to add a sample entry and run validation. Validation flags a missing required field, duplicate asset identifier, missing SVG, or invalid SVG. | Release links, license information, contributor instructions, and validation results. |

## How to judge the thesis outcome

Agree on participant numbers, recruitment, and any university approvals with the supervisor before testing. Give designers equivalent tasks to find, adapt, and export a border with Kbach Khmer and with their usual tools. Give developers equivalent tasks to integrate a border at two widths. Define success before each session using the observable results above. Record completion, time, errors, and feedback for each workflow.

Report what participants completed, where they needed help, and what changed between workflows. Cultural reviewers assess naming, visual fidelity, and contextual descriptions. Keep their corrections alongside the relevant asset records. Completing the evaluation requires reporting the observed results, including outcomes where the toolkit offered little or no improvement.

## Deferred beyond the first release

A full UI component system, custom fonts, an online vector editor, public visitor accounts, a marketplace, a functional icon set, and framework-specific adapters are outside this release. The collection is curated through reviewed contributions.

## Release decision

The team can call the software release finished when the pilot decisions are recorded, the agreed inventory is complete, and every acceptance check passes against the same release version. Link the evidence beside each check. An asset with unresolved permission or cultural-review issues stays unpublished. If that changes the agreed count or category coverage, record a replacement or agree on a revised scope before sign-off.

The thesis evaluation is complete when the agreed sessions and cultural review are documented and their findings are reported. University submission and approval follow the department’s own requirements.
