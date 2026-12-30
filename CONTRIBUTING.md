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
  [document 06](document/06-asset-and-cultural-documentation-guide.md). The test shapes
  in `packages/kbach-khmer/test/fixtures` must stay clearly labelled and never ship in the package.
- Do not publish the package. Publication, versioning and licensing are team decisions.
- Planning documents in `document/` are maintained by the team and are excluded from Prettier.

## Interface text

The website is written in English and Khmer. Text people read never goes directly in a component.

1. Add the English to a file in `apps/web/messages/en/`. Write whole sentences, and use values such
   as `{name}` instead of joining pieces.
2. Add a Khmer draft with the same key in `apps/web/messages/km/`. Use the words in the
   [glossary](document/17-khmer-interface-glossary.md). If you do not know Khmer, leave the key out:
   the page shows English and a reviewer adds it later.
3. Use it with `useTranslations`, or `getTranslations` in a server component. A module without
   components returns the key and values, and the component translates them.
4. Mark text that stays English, such as an asset name or an API message, with `lang="en"`.
5. Run `pnpm --filter web test`. It finds missing keys, missing values, unused messages and new
   hard-coded text.

Only a fluent reviewer may set a file to `reviewed` in `apps/web/messages/review-status.json`. When
its English changes later, the test asks for a new review.
