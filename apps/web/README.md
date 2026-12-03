# apps/web — catalog, documentation and playground (reserved)

Not implemented yet. This directory is reserved for the future website described in
[document 04](../../document/04-technical-architecture-and-border-pilot.md) and
[document 08](../../document/08-user-flows-and-wireframes.md).

**Future responsibilities**

- Public bilingual (Khmer and English) catalog with search, filters and asset detail pages.
- Developer documentation for the installed `kbach-khmer` package version.
- Customization playground that calls the library's shared engine (`renderBorder`,
  `exportBorderSvg`) so previews match installed-package output.
- Browser-only PNG export via canvas, kept outside the core library.
- Team administration screens for draft, review and publication, backed by `apps/api`.

**Planned dependencies** (versions to be pinned when the app is scaffolded): Next.js with
TypeScript (App Router), the workspace `kbach-khmer` package, and the `apps/api` REST API.
