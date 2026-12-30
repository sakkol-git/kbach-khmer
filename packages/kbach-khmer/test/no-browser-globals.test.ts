import { afterEach, describe, expect, it, vi } from "vitest";

// `URL` and `Blob` are left alone because the test runner itself uses them
// for module loading; the packed-package check (scripts/verify-package.mjs)
// also runs the built library in a bare Node.js process.
const BROWSER_GLOBALS = [
  "window",
  "document",
  "navigator",
  "location",
  "self",
  "fetch",
  "XMLHttpRequest",
  "localStorage",
  "CSSStyleSheet",
  "HTMLElement",
];

describe("Node.js import and rendering without browser globals", () => {
  const saved = new Map<string, PropertyDescriptor | undefined>();

  afterEach(() => {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete (globalThis as Record<string, unknown>)[name];
    }
    saved.clear();
    vi.resetModules();
  });

  it("imports and renders while any access to browser or network globals throws", async () => {
    for (const name of BROWSER_GLOBALS) {
      saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          throw new Error(`library accessed global "${name}"`);
        },
      });
    }

    vi.resetModules();
    const lib = await import("../src/index.js");
    const { devGeometricBorder } = await import("./fixtures/dev-geometric-border.js");

    const css = lib.renderBorder(devGeometricBorder, { color: "#224466", motifSize: 30 });
    expect(css.backgroundSize).toBe("30px 14px");
    const file = lib.exportBorderSvg(devGeometricBorder, { width: 90 });
    expect(file.tileCount).toBe(2);
    expect(() => lib.renderBorder(devGeometricBorder, { color: "blue" })).toThrow(
      lib.KbachKhmerError,
    );

    const { devBrickPattern } = await import("./fixtures/dev-brick-pattern.js");
    expect(lib.renderPattern(devBrickPattern).backgroundRepeat).toBe("repeat");
    expect(lib.exportPatternSvg(devBrickPattern, { width: 80, height: 40 }).rows).toBe(2);

    const { devDoorway } = await import("./fixtures/dev-doorway.js");
    const icon = lib.renderIcon(devDoorway, { size: 32, color: "#224466" });
    expect(icon.svg).toContain('width="32" height="32"');

    const { devLoader } = await import("./fixtures/dev-loader.js");
    expect(lib.renderLoader(devLoader, { size: 40 }).svg).toContain('width="40" height="20"');
  });

  it("exports only the public API from the package root", async () => {
    const lib = await import("../src/index.js");
    expect(Object.keys(lib).sort()).toEqual([
      "BORDER_SCHEMA_VERSION",
      "ICON_SCHEMA_VERSION",
      "KbachKhmerError",
      "LOADER_SCHEMA_VERSION",
      "PATTERN_SCHEMA_VERSION",
      "TECHNICAL_LIMITS",
      "exportBorderSvg",
      "exportPatternSvg",
      "isHexColor",
      "renderBorder",
      "renderDrawing",
      "renderIcon",
      "renderLoader",
      "renderPattern",
      "shapeBounds",
      "validateBorderAsset",
      "validateDrawing",
      "validateIconAsset",
      "validateLoaderAsset",
      "validatePatternAsset",
    ]);
  });
});
