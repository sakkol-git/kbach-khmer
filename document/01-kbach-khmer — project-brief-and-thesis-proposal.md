# Kbach Khmer — Project Brief and Thesis Proposal

**Proposed thesis title** — *Design and Evaluation of an Open-Source Khmer Ornament Toolkit for Digital Interfaces*  
**Status** — Discussion draft for the project team and thesis supervisor

### Project brief

Kbach Khmer is a proposed open-source library of Khmer ornamental artwork for designers and web developers. The team will create a curated collection, document each asset in Khmer and English, and build two ways to use it. A designer will be able to find, customize, and download artwork from a public website. A developer will be able to use the same artwork in a web project through a small React package.

The proposed pilot is a decorative border for a page on the YAD website. A designer should be able to find the border by its Khmer name, identify its creator and reuse terms, choose a color, and download it. A developer should be able to place it on the page so the motif repeats cleanly at phone and desktop widths. The team will select the page with YAD and use this first asset to estimate the effort required for the collection.

### Problem and research question

Using Khmer ornament in an interface involves several decisions. A designer needs to identify a suitable motif, understand its documented context, and establish how the artwork may be reused. A developer needs a digital file that scales, changes color, or repeats as the design requires. Our starting hypothesis is that gathering this information and preparing the artwork across separate sources and tools creates avoidable work. Early conversations with designers and developers, together with a review of existing collections, will establish where difficulties actually occur.

**Research question** — How does a documented Khmer ornament toolkit affect designers’ and developers’ ability to find, adapt, and integrate Khmer ornament into a web interface compared with their usual workflow?

### Objectives and proposed deliverables

| Objective | Proposed deliverable |
|---|---|
| Make a focused collection available for reuse | Original or permission-cleared artwork with Khmer and English names, category, creator, source, and reuse terms. Cultural descriptions will identify their source and be included where verified. |
| Help designers find and adapt the artwork | A bilingual catalog with search, filters, and previews. Users can change color and size, adjust repetition where appropriate, and export SVG or PNG. |
| Help developers integrate the artwork | Downloadable SVG assets, a small React package, and examples showing how to place a motif or repeat a border without distorting it. |
| Evaluate use in practice | A YAD page prototype, a second demonstration in a different layout, and a report on usability findings and cultural review. |

**Proposed scope.** The initial estimate is 25–40 assets across a few agreed categories, with ornaments, borders, corners, and textile patterns as candidates. The team will confirm the categories and quantity after completing the pilot and checking reviewer availability. A full UI component system, custom fonts, a vector editor, accounts, a marketplace, and additional framework packages are deferred.

### Research and evaluation approach

1. **Study the current workflow.** Ask designers and developers to walk through a recent example of finding and using ornamental artwork. Review relevant Khmer visual collections and digital asset libraries. Use the findings to refine the problem statement and select representative tasks.
2. **Build and review one complete example.** Trace the YAD border from drawing and source documentation through cultural review, export, and placement on the page. Record the time and revisions required before committing to a collection size.
3. **Evaluate the toolkit.** Give participants comparable tasks using Kbach Khmer and their usual tools. A designer might locate a reusable border and export it in a specified color. A developer might integrate a repeating border at two screen widths. Define success criteria in advance, vary the order of the two workflows where feasible, and record completion, time, errors, and participant feedback.
4. **Review cultural documentation.** Ask people knowledgeable about kbach to assess names, classifications, visual fidelity, and claims about meaning or use. Record corrections and unresolved questions. Report these findings alongside the usability results so each conclusion can be traced to the people qualified to assess it.

### Team responsibilities and expected contribution

The proposed engineering lead will own the catalog, export tools, package, and YAD integration. The design lead will own original artwork, drawing conventions, and visual quality. The kbach documentation lead will own classification, Khmer terminology, source records, and coordination with cultural reviewers. All members will contribute to research, testing, and thesis writing. The team will confirm these responsibilities against member strengths and departmental assessment criteria.

The expected contribution is a reusable collection with documented origins, working software for adapting and integrating it, and evidence about which parts of that workflow the toolkit improves or leaves difficult. The YAD pilot gives the team a concrete setting in which to demonstrate and examine those results.

### Decisions for the team and supervisor

- Does the department accept a toolkit and its evaluation as a final thesis, and how will individual contributions be assessed?
- Which YAD page and ornament should anchor the pilot, and who can review the artwork and its documentation?
- What evidence, participant approvals, and submission milestones does the department require?
- Given the deadline and the effort measured in the pilot, what collection size can the team draw, document, review, and test well?