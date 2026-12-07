import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const GLOBALS = [
  "window",
  "document",
  "DOMParser",
  "navigator",
  "location",
  "fetch",
  "localStorage",
];

describe("importer without browser globals", () => {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  afterEach(() => {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete (globalThis as Record<string, unknown>)[name];
    }
    saved.clear();
    vi.resetModules();
  });

  it("imports and converts while any access to browser globals throws", async () => {
    for (const name of GLOBALS) {
      saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          throw new Error(`importer accessed global "${name}"`);
        },
      });
    }
    vi.resetModules();
    const { importSvg } = await import("../src/index.js");
    const bytes = new Uint8Array(
      readFileSync(join(import.meta.dirname, "..", "samples", "icon-supported.svg")),
    );
    expect(importSvg(bytes, { kind: "icon" }).ok).toBe(true);
  });

  it("is not reachable from the runtime library", () => {
    const runtime = readFileSync(
      join(import.meta.dirname, "..", "..", "kbach-khmer", "dist", "index.js"),
      "utf8",
    );
    expect(runtime).not.toMatch(/saxes|svg-import/);
  });
});
