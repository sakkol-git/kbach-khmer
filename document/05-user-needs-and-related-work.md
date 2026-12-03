# Kbach Khmer — User needs and related-work study

**Status** — Research protocol ready for team review. Interviews and the related-work assessment have yet to be conducted. Engineering and design lead developer and designer interviews. The documentation lead coordinates cultural sources.

## Study purpose

Establish how frontend developers currently find, adapt and integrate Khmer ornament, and identify which difficulties the JavaScript library should address. Study designers as users of the supporting catalog and playground. The hypothesis is that reviewed assets, documented configuration and reusable code can reduce integration effort.

## Participants and recruitment

Recruit frontend developers who have built a web interface, including people outside the project team. Include designers who prepare web artwork. Record experience, familiar frameworks, Khmer language familiarity and previous use of Khmer ornament. Seek knowledgeable cultural reviewers for terminology and visual interpretation. Agree recruitment numbers and any university procedures with the supervisor. Participation should be voluntary, with explicit permission before recording.

## Interview guide

Ask about a recent actual task before showing Kbach Khmer.

1. What were you building, and why did you want Khmer visual elements?
2. Where did you search? Walk through the tools and files you used.
3. How did you decide whether an asset suited the page and could be reused?
4. What changes did you make to color, proportions or repetition?
5. How did you integrate it, and what failed on smaller screens?
6. What information about the motif was available, and what remained uncertain?
7. Which step required the most work? What evidence or example illustrates that?
8. After seeing the proposed workflow, which feature would help your next task? What would still be difficult?

Capture observations and direct quotations separately from researcher interpretations. Give each participant an anonymous identifier. Avoid collecting private project files or credentials during demonstrations.

## Related-work review procedure

Review Khmer collections and cultural documentation, general SVG/icon libraries, pattern generators, and libraries that provide configurable visual elements. Search using both Khmer and English terms selected with the documentation lead. Record the search date, exact query, source and inclusion reason. Prefer original project documentation, creator records and cultural publications for claims.

For each candidate, inspect an actual asset and its reuse documentation. When testing software, record the version and steps. Distinguish features verified through use from features described in documentation.

| Review field | Evidence to record |
| --- | --- |
| Identity | Project or publication, creator, URL, access date and version |
| Collection | Asset categories, documented Khmer coverage and representative examples |
| Provenance | Creator attribution, source information and reuse terms |
| Cultural guidance | Named reviewers or sources, context and uncertainty |
| Discovery | Languages, search terms, filters and asset documentation |
| Customization | Editable properties, repeat behavior and export formats |
| Developer use | Package interface, framework dependencies, examples and installation |
| Observed limitations | Reproducible difficulty, affected task and supporting evidence |

Candidate discovery can begin with the Lucide guide mentioned in the proposal discussion and relevant Khmer collections identified by the cultural reviewer. Their inclusion is a research lead, and their suitability requires inspection. Avoid a uniqueness claim until this review is complete.

## Analysis and decisions

Group observations by discovery, documentation, adaptation and integration. For every proposed requirement, link the supporting observation or source, identify the affected user and describe a testable outcome. Record conflicting needs and uncertainty. Prioritize frequent or severe task obstacles against implementation effort.

Use this finding record for each supported issue.

| Field | Entry to complete after research |
| --- | --- |
| Finding identifier | Stable reference |
| User and task | Role and concrete activity |
| Observation | What happened, including errors or assistance |
| Evidence | Anonymous session reference or source passage |
| Interpretation | Explanation and alternative interpretations |
| Product decision | Requirement, scope change or further question |
| Confidence | Evidence breadth and limitations |

## Completion criteria

The team has completed the agreed interviews, inspected related work, documented findings and updated the scope with evidence links. The supervisor has reviewed the problem statement and the proposed comparison workflow. Report the actual participant and source counts when available.
