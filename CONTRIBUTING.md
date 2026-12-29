# Contributing

This is a pre-release thesis project. Changes are reviewed by the project team.

## Set up

1. Install Node.js 26 (Active LTS; see `.nvmrc`) and pnpm 12.25.1 (pinned in `package.json`).
2. `pnpm install --frozen-lockfile`

## Before opening a pull request

Run the full check, which is the same set of steps CI runs:

```bash
pnpm check
```

It runs `format:check`, `lint`, `typecheck`, `test`, `build`, `verify:package` and `verify:release`. Run
`pnpm format` to fix formatting.

## Guidelines

- Keep the core library (`packages/kbach-khmer/src`) free of DOM, browser-global, network,
  backend and framework dependencies. Importing it must have no side effects.
- Add or update tests for behaviour changes. Keep output deterministic.
- Change the asset contract only with a schema version decision recorded in `document/`.
- Do not add artwork, Khmer names or cultural claims without the source, permission and review
  records required by
  [document 06](document/06-asset-and-cultural-documentation-guide.md). Development fixtures
  must stay clearly labelled and must not be exported from the package root.
- Do not publish the package. Publication, versioning and licensing are team decisions.
- Planning documents in `document/` are maintained by the team and are excluded from Prettier.
