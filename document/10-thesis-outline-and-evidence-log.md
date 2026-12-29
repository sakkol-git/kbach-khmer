# Kbach Khmer — Thesis outline and evidence log

**Status** — Working structure pending the university's thesis template. Chapters describing results will be written from collected evidence. All three members contribute and review each other's work.

## Proposed thesis structure

| Chapter | Content and evidence | Lead |
| --- | --- | --- |
| Introduction | Context, observed problem, research question, objectives, scope and expected contribution | Engineering, with whole-team review |
| Related work | Cultural sources, existing collections, developer tools and evidence supporting the selected gap | Documentation, with engineering and design |
| Methodology | User research, asset review, iterative pilot, evaluation design, recruitment and data handling | Whole team |
| Design and implementation | Library API, shared engine, asset representation, backend lifecycle, website flows and design decisions | Engineering and design |
| Evaluation and findings | Actual technical checks, participant outcomes, cultural feedback and revisions | Each evaluation lead |
| Discussion and conclusion | Answers supported by results, limitations, contributions and future work | Whole team |
| References and appendices | Source bibliography, instruments, approved samples, release manifest and permitted evidence | Documentation coordinates |

Use the department's required chapter names and submission format when available. Keep the official title and research question consistent across the manuscript, proposal and presentation.

## Evidence register

Maintain the following table as work occurs. Add real records with stable identifiers and links to the actual artifacts.

| ID | Date | Type | Claim or decision supported | Artifact and version | Owner | Review status |
| --- | --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Add the first pilot record when work begins | Pending | Pending | Pending |

Evidence types include interview observation, related-work source, artwork source, permission, cultural review, API verification, rendered screenshot, export sample, participant result and release manifest. Record where evidence came from and what it can establish. A source inspection, automated check and live end-to-end demonstration should be identified accurately.

## Decision log

| Decision | Current position | Evidence or next confirmation |
| --- | --- | --- |
| Core product | Framework-independent JavaScript library | Agreed project direction |
| Supporting platform | Catalog, shared engine and managed backend | Architecture document 4 |
| Proposed stack | TypeScript, Vite, Next.js, NestJS, PostgreSQL and object storage | Validate through pilot and pin versions at setup |
| Package behavior | Approved versioned snapshots bundled for independent rendering | Verify release and offline-backend checks |
| Collection | Planning range of 25–40 distinct assets | Set final count after measuring pilot effort |
| Second integration | Vue proposed alongside plain JavaScript | Confirm through pilot |
| Schedule | Illustrative 12 weeks | Confirm deadline, availability and backend effort |
| Cultural coverage | Selected reviewed motifs and sourced principles | Agree categories and reviewers |
| Khmer interface typeface | Kantumruy Pro, chosen by the team on 2026-12-07 (SIL OFL, variable weight, Khmer and Latin subsets, per the Google Fonts repository) | Confirm the heading typeface: since 2026-12-30 Khmer headings use Kantumruy Pro, and only short titles marked `khmer-title` use Moul. **Previous position:** Moul for every `h1` and `h2`. Reason: on a Khmer page that would set every heading in a heavy display face. Pair with a Latin typeface in the design lead's tokens, test Khmer and English line heights at every size, and bundle the font files with the OFL text |
| Website interface language | First version: English interface text, with bilingual (Khmer and English) asset-name fields. A Khmer name shows as "not assigned" until a reviewed name exists. Recorded 2026-12-07. **Engineering direction, 2026-12-30:** prepare an English and Khmer interface with `next-intl`, keep the current URLs and store the choice in a cookie. English stays the only production language until the Khmer text is reviewed. Alternatives considered: language prefixes in URLs, local storage, and a preference in the member record. Affected: `I18N_MASTER_PLAN.md`, document 17 and the `apps/web` README | Turn on the Khmer interface once reviewed translations exist. Reconsider language prefixes after measuring response times (plan step 2.2), or when the site is opened to search engines. The documentation lead reviews the Khmer wordmark in the header |
| Website fonts | Geist, Geist Mono and Kantumruy Pro self-hosted through Fontsource packages; no font requests to third-party servers. Recorded 2026-12-07 | Confirm that the OFL notices ship with any deployed build |
| Website styling | Tailwind CSS v4 utility classes, reading the shared design tokens. `/design/tokens.css` stays the source of truth: Tailwind only exposes the tokens as utilities, and light and dark themes need no `dark:` variants. Revised 2026-12-07 at the team's request. **Previous position (2026-12-07, earlier the same day):** plain CSS with CSS modules and no framework, chosen by engineering without a team decision, to avoid a styling dependency. Alternative considered: keeping plain CSS. Affected: document 12 and the `apps/web` README | Revisit if the administration screens need a component library |
| Administration screens | Deferred: no contributor, review or publication screens in the first web client. Recorded 2026-12-07 | Build them with `apps/api` |
| Umbrella name | **KhmerCanvas**, chosen by the team on 2026-12-07 as the umbrella name for a wider scope (ornaments, icons, frames, illustrations, graphics, costume and emoji assets). **Kbach Khmer** stays as the name of the first collection, the ornament and border library. Previous position: "Kbach Khmer" for the whole project, because the scope was borders only. Alternatives considered: Rachana, Rachana UI, Khmer UI (clashes with Microsoft's Khmer UI typeface), Khmerkit and CamKit (an existing camera toolkit on npm). Applied 2026-12-07 to the website name, metadata, header and footer, the root README, the documents index and the web README. The `kbach-khmer` package, its import paths, the collection name and the titles of the numbered documents are unchanged. The Khmer-script wordmark was removed from the header, because it spelled the old name and no reviewed Khmer form of the new name exists. | Check before use: a registrar check of the domain and package names (on 2026-12-07 `khmercanvas` was not found on npm, PyPI or GitHub and `khmercanvas.com` showed no registration, which reserves nothing); a trademark search, since the name is close to Canva and Canvas LMS; and review of any Khmer-language form by the documentation lead. Do not describe the project as open source until the licensing decision is made |
| Catalog content | The catalog lists only pieces published by the server. The package samples appear on the homepage and in the docs, drawn by the package. A published piece shows code that loads it from the server and draws it with the npm package. Decided on 2026-12-29. **Previous position:** the catalog listed published pieces and package samples together. Any website may read the published catalog, without cookies; Studio stays limited to the project website. Affected: document 12 | Decide the reuse terms of published artwork |
| Library license and name | MIT License for `packages/kbach-khmer`, including its geometric test samples, under the package name `kbach-khmer`. Version 0.1.0 contains no Khmer artwork. Decided on 2026-12-29. **Previous position:** no license, provisional name, package marked private. Alternative considered: waiting for reviewed artwork. Affected: documents 11, 12 and 16 | Confirm with the team. Decide artwork reuse terms and the license of the rest of the repository separately |
| Cultural approval | Required for every publication. Agreed by the engineering lead on 2026-12-29. Each decision records the reviewer's name, date and evidence. Affected: documents 4, 13, 15 and 16 | Confirm with the documentation lead. Also confirm that a team member may record the decision of an outside reviewer: this is built, but was not separately agreed |
| Cultural claims | Each statement has its own type, source, scope and decision. Visitors see accepted claims with their sources; disputed and rejected claims stay private. An asset can be published when some of its claims are not accepted. Built on 2026-12-29. **Previous position:** one private notes text. Alternative considered: showing disputed claims publicly with a label. Affected: documents 4, 6, 13, 14, 15 and 16 | Confirm with the documentation lead, especially whether disputed claims should be public |

For a revised decision, retain the previous position, date, reason, alternatives considered and affected documents. Update the scope and plan together when a decision changes deliverables.

## Open decisions and owners

| Decision required | Owner | Needed before |
| --- | --- | --- |
| Thesis rubric, official deadline and approval process | Engineering with supervisor | Final proposal approval |
| Named team responsibilities and available hours | Whole team | Committing milestone dates |
| Pilot motif, source, rights evidence and reviewer | Design and documentation | Publishing pilot artwork |
| YAD pilot page and integration arrangements | Engineering with YAD contact | Demonstrating the YAD integration |
| Participant numbers and university procedures | Evaluation leads with supervisor | External participant sessions |
| Hosting provider and supported dependency versions | Engineering | Deployment setup |
| Name a fluent reviewer for the Khmer interface | Documentation lead | The catalog pilot in the translation plan (step 3.2) |
| Approve the "Decide first" terms in document 17 | Documentation lead, with the design lead for border terms | The catalog pilot in the translation plan (step 3.2) |
| Whether a first visit follows the browser's language, and whether the documentation pages are translated in the first Khmer release. Engineering proposes yes to the first, and deferring the second if review time is short | Whole team | Turning on the Khmer interface |
| Finish the KhmerCanvas rename: domain, package scope or organisation name, titles of the numbered documents, a reviewed Khmer-script form if wanted | Engineering with documentation lead | Publishing anything under the name |

## Contribution record

Each member records the date, task, linked output, review performed and hours spent. Include drawing revisions, terminology research, permissions, testing and thesis writing. Summarize contributions using the department's assessment criteria.

## Submission checks

Check the manuscript against the actual evaluated release and source register. Every result must have evidence, every cultural claim must retain its scope and source, and every cited work must appear in the bibliography. Confirm figures are readable, bilingual text renders correctly and screenshots identify the relevant build. Explain remaining limitations and distinguish planned features from delivered behavior.

Rehearse a short library integration and the border publishing workflow. Prepare explanations of how the research question shaped implementation, what the evaluation found and what each teammate contributed. Assemble the final materials according to the university's submission requirements.
