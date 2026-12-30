import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_COLOR } from "./artwork";
import { COLOR_STORAGE_KEY } from "./catalog-color";

const stored = new Map<string, string>();

/** The module as a freshly loaded page has it. */
async function load() {
  vi.resetModules();
  return import("./catalog-color");
}

beforeEach(() => {
  stored.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("catalog color", () => {
  it("is still there after the page loads again", async () => {
    (await load()).setCatalogColor("#A3312A");
    expect((await load()).catalogColor()).toBe("#a3312a");
  });

  it("starts in the default color, and forgets a choice that was reset", async () => {
    const page = await load();
    expect(page.catalogColor()).toBe(DEFAULT_COLOR);
    page.setCatalogColor("#a3312a");
    page.setCatalogColor(DEFAULT_COLOR);
    expect(stored.size).toBe(0);
    expect(page.catalogColor()).toBe(DEFAULT_COLOR);
  });

  it("ignores a stored value that is not a color", async () => {
    stored.set(COLOR_STORAGE_KEY, "red;}");
    expect((await load()).catalogColor()).toBe(DEFAULT_COLOR);
  });

  it("keeps the choice on the page when storage is blocked", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    const page = await load();
    const heard = vi.fn();
    page.subscribeCatalogColor(heard);
    page.setCatalogColor("#a3312a");
    expect(heard).toHaveBeenCalledOnce();
    expect(page.catalogColor()).toBe("#a3312a");
  });
});
