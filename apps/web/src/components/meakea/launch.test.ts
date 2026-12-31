import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api/client";
import { launchFailureOf, takeLaunchTicket } from "./launch";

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

  it("tells a refused app apart from an expired code and an outage", () => {
    const failure = (code: ConstructorParameters<typeof ApiError>[0], status: number) =>
      launchFailureOf(new ApiError(code, "", { status }));
    expect(failure("IDENTITY_REJECTED", 502)).toBe("rejected");
    expect(failure("UNAUTHENTICATED", 401)).toBe("expired");
    expect(failure("FORBIDDEN", 403)).toBe("noAccess");
    expect(failure("IDENTITY_UNAVAILABLE", 503)).toBe("failed");
    expect(launchFailureOf(new Error("offline"))).toBe("failed");
  });
});
