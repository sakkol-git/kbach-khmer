# Design tokens (draft)

Draft design tokens for the future website (`apps/web`) and the examples, prepared on
2026-12-07 for the design lead to review. Nothing here is final.

- [`tokens.css`](tokens.css) is the source of truth: plain CSS custom properties, no build step.
  The website (`apps/web`) exposes these tokens to Tailwind CSS through a theme block; it never
  redefines a value, so edit the tokens here.
- [`check-contrast.mjs`](check-contrast.mjs) checks WCAG contrast for every semantic color pair in
  both themes (`pnpm design:contrast`). It also runs as part of `pnpm check`.

The `kbach-khmer` library ships no CSS and does not use these tokens.

## Direction

Premium, precise and modern, like a well-made developer tool. **The interface stays neutral so the
reviewed ornament carries the color.** Principles were drawn from Vercel's Geist, Linear, Stripe,
Apple and Radix Colors. No colors, logos or illustrations were copied from them.

## What is in `tokens.css`

| Group             | Tokens                                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Color scales      | `neutral`, `accent`, `danger`, `success`, `warning`: 12 steps each, light and dark, generated in OKLCH                                       |
| Semantic colors   | `--color-bg`, `--color-surface`, `--color-text`, `--color-accent`, `--color-border-control`, `--color-canvas` and more. Components use these |
| Typography        | `--font-sans` (Geist, with Kantumruy Pro for Khmer glyphs), `--font-khmer`, `--font-mono`; sizes 12–60px; separate Khmer line heights        |
| Spacing, radius   | 4px grid (`--space-*`); `--radius-sm` to `--radius-xl`                                                                                       |
| Elevation, motion | `--shadow-*` per theme; `--duration-*` and easing, off under `prefers-reduced-motion`                                                        |
| Themes            | Light by default, dark from `prefers-color-scheme`, or forced with `data-theme="light"` / `data-theme="dark"` on the root element            |

Scale steps: 1–2 backgrounds, 3–5 component fills, 6–8 borders, 9–10 solid fills, 11 secondary
text, 12 primary text.

## Rules

- Use semantic tokens in components, not scale steps.
- Mark Khmer text with `lang="km"`. It then uses Kantumruy Pro, line height 1.8 and no letter
  spacing.
- The accent (ink blue) is a **provisional, culturally neutral placeholder**. An accent with claimed
  cultural meaning needs the documentation lead's confirmation and source first (document 06).
- Show ornament previews on `--color-canvas`, never on accent or status colors.

## Fonts

Geist, Geist Mono and Kantumruy Pro are licensed under the SIL Open Font License. The font files
are not in the repository yet. Production must self-host them with their license text; do not load
them from a third-party CDN.

## Changing tokens

1. Edit `tokens.css`. The dark scales appear twice (`[data-theme="dark"]` and the
   `prefers-color-scheme` block) and must match; the checker enforces this.
2. Run `pnpm design:contrast` and fix any failure.
3. Update the published design-system page so the design lead's reference stays in step.

## Questions for the design lead

1. Keep Geist for Latin text, or use Kantumruy Pro's own Latin letters everywhere?
2. Keep the quiet ink-blue accent, or choose another?
3. Is the warm gray right next to the pilot artwork once it exists?
4. Are the Khmer line heights right with real names from the asset inventory?
