import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CODE_STORAGE_KEY } from "./code-choice";

const BORDER = ["css", "js", "vue", "react", "node"];
const ICON = ["js", "vue", "react", "a11y", "svg"];
const stored = new Map<string, string>();

/** The module as a freshly loaded page has it. */
async function load() {
  vi.resetModules();
  return import("./code-choice");
}

beforeEach(() => {
  stored.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("code choice", () => {
  it("opens on the first tab until something is chosen", async () => {
    const { chosenTab, codeChoice } = await load();
    expect(chosenTab(codeChoice(), BORDER)).toBe(0);
  });

  it("is still there after the page loads again", async () => {
    (await load()).chooseCode("react");
    const { chosenTab, codeChoice } = await load();
    expect(chosenTab(codeChoice(), BORDER)).toBe(BORDER.indexOf("react"));
    expect(chosenTab(codeChoice(), ICON)).toBe(ICON.indexOf("react"));
  });

  it("falls back to an earlier choice when the newest is not offered", async () => {
    const { chooseCode, chosenTab, codeChoice } = await load();
    chooseCode("react");
    chooseCode("svg");
    expect(chosenTab(codeChoice(), ICON)).toBe(ICON.indexOf("svg"));
    expect(chosenTab(codeChoice(), BORDER)).toBe(BORDER.indexOf("react"));
  });

  it("ignores a stored value it does not know", async () => {
    stored.set(CODE_STORAGE_KEY, "<b> cobol");
    const { chosenTab, codeChoice } = await load();
    expect(chosenTab(codeChoice(), BORDER)).toBe(0);
  });

  it("keeps the choice on the page when storage is blocked", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    const { chooseCode, codeChoice, subscribeCodeChoice } = await load();
    const heard = vi.fn();
    subscribeCodeChoice(heard);
    chooseCode("vue");
    expect(heard).toHaveBeenCalledOnce();
    expect(codeChoice()).toBe("vue");
  });
});
