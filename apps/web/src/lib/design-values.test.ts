import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain JavaScript shared with `pnpm design:values`
import { checkClasses, checkCss } from "../../../../design/check-values.mjs";

interface Problem {
  readonly line: number;
  readonly found: string;
}
const inClasses = (classes: string): string[] =>
  (checkClasses(`<p className="${classes}">`) as Problem[]).map((problem) => problem.found);
const inCss = (body: string): string[] =>
  (checkCss(`.a {\n  ${body}\n}`) as Problem[]).map((problem) => problem.found);

describe("check for hand-typed design values", () => {
  it("accepts roles, steps, controls and corners", () => {
    expect(
      inClasses(
        "text-title sm:-mt-2 gap-x-16 min-h-control-compact rounded-panel hover:bg-fill h-48 leading-none font-medium duration-(--duration-press) max-w-form grid-cols-[minmax(0,1fr)_22rem]",
      ),
    ).toEqual([]);
  });

  it.each([
    "text-sm",
    "text-[15px]",
    "sm:text-4xl",
    "tracking-[-0.04em]",
    "leading-[1.6]",
    "font-bold",
    "rounded-lg",
    "rounded-[9px]",
    "shadow-sm",
    "duration-150",
    "gap-1.5",
    "lg:py-18",
    "-mt-7",
    "p-[3px]",
    "min-h-10",
    "size-11!",
    "bg-[#414eb5]",
  ])("refuses the class %s", (name) => {
    expect(inClasses(`grid ${name} text-fg`)).toEqual([name]);
  });

  it.each([
    "font-size: 0.9375rem;",
    "letter-spacing: -0.05em;",
    "border-radius: 9px;",
    "padding: 10px var(--gutter);",
    "transition: color 150ms;",
    "color: #414eb5;",
  ])("refuses the declaration %s", (declaration) => {
    expect(inCss(declaration)).toHaveLength(1);
  });

  it("accepts tokens, hairlines and explained exceptions", () => {
    expect(inCss("padding: var(--space-2) 0; margin-bottom: -1px;")).toEqual([]);
    expect(inCss("background: #fff; /* design-ok: paper */")).toEqual([]);
    expect(inCss("background: #fff; /* design-ok: */")).toHaveLength(1);
  });

  it("refuses inline type sizes", () => {
    expect(checkClasses("<p style={{ fontSize: 15 }} />")).toHaveLength(1);
  });
});
