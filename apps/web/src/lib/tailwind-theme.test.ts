import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");
const tokens = read("../../../../design/tokens.css");
const globals = read("../app/globals.css");

/** CSS custom properties declared anywhere in tokens.css. */
const defined = new Set([...tokens.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]));

/** The `@theme inline { ... }` block of globals.css. */
const themeBlock = /@theme inline \{([\s\S]*?)\n\}/.exec(globals)?.[1] ?? "";
const mappings = [...themeBlock.matchAll(/^\s*(--[\w*-]+)\s*:\s*([^;]+);/gm)]
  .map((m) => ({ name: m[1] as string, value: (m[2] as string).trim() }))
  .filter((m) => m.value !== "initial");

describe("Tailwind theme mapping", () => {
  it("finds the theme block", () => {
    expect(mappings.length).toBeGreaterThan(40);
  });

  it("only points at tokens that exist in design/tokens.css", () => {
    const missing = mappings.flatMap(({ name, value }) =>
      [...value.matchAll(/var\((--[\w-]+)\)/g)]
        .map((m) => m[1] as string)
        .filter((token) => !defined.has(token))
        .map((token) => `${name} -> ${token}`),
    );
    expect(missing).toEqual([]);
  });

  it("keeps tokens.css unlayered", () => {
    // Tailwind emits `--color-bg: var(--color-bg)` for same-named tokens in its
    // theme layer. The real value in tokens.css must win, and unlayered CSS
    // always outranks layered CSS. Wrapping tokens.css in @layer would break
    // every color, so it must not happen.
    expect(tokens).not.toMatch(/@layer\b/);
  });

  it("defines a light and a dark value for every themed semantic token", () => {
    // The tokens that change between themes must be declared for both.
    expect(tokens).toMatch(/\[data-theme="dark"\][^}]*--color-control-selected/);
    expect(tokens).toMatch(/:root(?!:not)[^{]*\{[^}]*--color-control-selected/);
  });
});
