import { afterEach, describe, expect, it, vi } from "vitest";
import { takeLaunchTicket } from "./launch";

describe("a launch from MEAKEA", () => {
  afterEach(() => vi.unstubAllGlobals());

  function open(href: string) {
    const replaceState = vi.fn();
    vi.stubGlobal("window", { location: { href }, history: { state: null, replaceState } });
    return replaceState;
  }

  it("takes the code out of the address and keeps the rest", () => {
    const replaced = open("https://site.example/studio?code=mk_sso_1&lang=km&appId=app");
    expect(takeLaunchTicket()).toEqual({ code: "mk_sso_1", appId: "app" });
    expect(String(replaced.mock.calls[0]?.[2])).toBe("https://site.example/studio?lang=km");
  });

  it("ignores an ordinary visit", () => {
    const replaced = open("https://site.example/studio?code=1");
    expect(takeLaunchTicket()).toBeNull();
    expect(replaced).not.toHaveBeenCalled();
  });
});
