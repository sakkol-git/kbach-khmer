import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();

/** The module as a freshly loaded page has it. */
async function load() {
  vi.resetModules();
  return import("./catalog-view");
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

describe("catalog view", () => {
  it("keeps each choice on its own after the page loads again", async () => {
    (await load()).drawingsChoice.set(true);
    const page = await load();
    expect(page.drawingsChoice.get()).toBe(true);
    expect(page.stillChoice.get()).toBe(false);
  });

  it("forgets a choice that was turned off", async () => {
    const { stillChoice } = await load();
    stillChoice.set(true);
    stillChoice.set(false);
    expect(stored.size).toBe(0);
    expect(stillChoice.get()).toBe(false);
  });

  it("keeps the choice on the page when storage is blocked", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    const { drawingsChoice } = await load();
    const heard = vi.fn();
    drawingsChoice.subscribe(heard);
    expect(drawingsChoice.get()).toBe(false);
    drawingsChoice.set(true);
    expect(heard).toHaveBeenCalledOnce();
    expect(drawingsChoice.get()).toBe(true);
  });
});
