# apps/api — asset management, review and publishing (reserved)

Not implemented yet. This directory is reserved for the future backend described in
[document 04](../../document/04-technical-architecture-and-border-pilot.md) and
[document 06](../../document/06-asset-and-cultural-documentation-guide.md).

**Future responsibilities**

- Authenticated team accounts and permissions for upload, review and publication.
- Asset, revision, source and reuse, review and design-guidance records.
- SVG intake validation (rejecting scripts, event handlers and external references) before previews.
- Review lifecycle: draft → submitted → changes requested or approved → published.
- Release snapshots: a manifest of approved revisions, checksums and engine version from which
  the library's `src/assets/` definitions are generated.

**Planned dependencies** (versions to be pinned when the app is scaffolded): NestJS with
TypeScript (REST), PostgreSQL, S3-compatible object storage, and the library's asset contract
types and validation.

The installed library never calls this API at render time.
