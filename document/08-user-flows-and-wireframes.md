# Kbach Khmer — User flows and wireframes

**Status** — Functional wireframes for implementation planning. Visual styling and reviewed artwork will develop through the pilot. Design leads screen composition and usability review.

## Developer flow

Open documentation → select a border → inspect reviewed context and reuse terms → adjust its configuration → copy the installation and usage example → integrate the installed library → verify at phone and desktop widths.

Show the package version beside examples and the asset revision on the detail page. Explain which package release contains an asset if it is newer than the developer's installed version. Offer plain JavaScript and Vue examples for the pilot.

## Designer flow

Browse or search in Khmer or English → filter category → open asset details → inspect sources and use guidance → change supported settings → choose SVG or PNG dimensions → download → open the result in the intended tool.

Preserve settings while moving between preview and export. Give clear results for empty search, unavailable assets, invalid settings and failed downloads. Loading a new asset resets incompatible controls to that asset's documented defaults.

## Public screen wireframes

```text
Catalog
[Search Khmer or English names                 ]
[Category filter]                               
[Preview + both names] [Preview + both names]    
[Preview + both names] [Preview + both names]    
[Result count / clear filters / empty state]    

Asset detail and playground
[Khmer name] [English name] [Category]           
[Revision / available package version]          
[Large preview              ] [Color value]     
[Responsive repeat preview  ] [Motif size]       
                              [Reset settings]  
[JavaScript example] [SVG] [PNG] [Copy CSS]      
[Creator / source / reuse terms]                
[Reviewed context / usage constraints]          

Developer documentation
[Install] [Asset types] [API] [Examples]         
[Selected package version]                     
[Minimal working example]                      
[Options, defaults, valid ranges and errors]    
[Framework integration and accessibility]       
```

On smaller screens, place controls below the preview, keep labels visible, and allow code blocks to scroll within their own area. Treat decorative previews appropriately for assistive technology and give each asset a descriptive text alternative. Announce results and errors without moving keyboard focus unexpectedly.

## Interaction references

The team agreed to study the following public sites for interaction patterns. Borrow how each workflow behaves. Do not copy layouts exactly, and do not copy logos, branding, artwork or visual identity. Kbach Khmer's visual identity comes from the design lead and the reviewed ornaments. Check each site's current version before relying on a detail.

| Screen | References | Patterns to study |
| --- | --- | --- |
| Catalog | Lucide or Icônes, with the Google Fonts script filter | Searchable asset grid, collection and category filters, filtering by Khmer or English |
| Asset detail and playground | Hero Patterns, Phosphor Icons and Haikei | Live tiling preview with CSS copying (Hero Patterns), customization controls and export actions (Phosphor), export at chosen dimensions (Haikei) |
| Credits and cultural context | Google Fonts "about" section, The Noun Project and museum collection pages such as Cooper Hewitt or Smithsonian Open Access | Creator and contributor credit, attribution and reuse terms, and structured source and provenance records ([document 06](<06-asset-and-cultural-documentation-guide.md>)) |
| Developer documentation | shadcn/ui and Radix UI documentation | Preview and code tabs, install steps, copy buttons and one runnable example per page (shadcn/ui). Option tables with types, defaults and valid ranges, an accessibility section and a version selector (Radix) |

Record any pattern the team adopts, and the reason, in the [document 10](<10-thesis-outline-and-evidence-log.md>) decision log.

## Team workflow

Sign in → create draft → upload source and SVG → complete metadata → validate → submit for review → address feedback → approve revision → publish catalog entry → select revision for a package release.

```text
Team asset list
[Status filter] [Category] [Create draft]
[Asset / revision / status / owner / last change]

Revision editor
[Artwork preview] [Upload / validation results]
[Bilingual names / category / creator]
[Sources / reuse terms / cultural claims]
[Configuration defaults and limits]
[Save draft] [Submit for review]
[Review history and requested corrections]

Review and publication
[Exact revision / file checksum]
[Visual findings] [Documentation findings]
[Request changes] [Approve]
[Publish approved revision]

Package release
[Version] [Approved revisions]
[Manifest and verification results]
[Build status] [Publication status / retry details]
```

Actions appear according to team permissions, and the backend independently authorizes them. Concurrent edits show a conflict with an opportunity to reload the latest revision. Preserve entered work where feasible after a recoverable validation or network error. A failed publication shows its status and offers an appropriate retry after reconciliation.

## Pilot walkthrough

Design and documentation leads review the screens with one border. Engineering demonstrates keyboard navigation and the exact published package example. Log each obstacle against a screen and task, agree its smallest correction, and verify it before external usability sessions. Complete technical and cultural checks from document 4 before calling the pilot ready.
