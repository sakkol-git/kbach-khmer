import { renderBorder, renderIcon } from "kbach-khmer";
import { describe, expect, it } from "vitest";
import {
  COLOR_PARAM,
  assetHref,
  colorFromParams,
  completeHex,
  playgroundHref,
  sizeFromParams,
} from "./playground-link";
import { homeCollection } from "./study-entries";

/** Reads search parameters from a playground link, as the asset page does. */
function paramsOf(href: string): URLSearchParams {
  return new URL(href, "http://localhost").searchParams;
}

describe("a color typed or pasted into the field", () => {
  it.each([
    ["8B5E34", "#8B5E34"],
    [" #8b5e34; ", "#8b5e34"],
    ["#abc", "#aabbcc"],
    ["F0c", "#FF00cc"],
    ["#8B5E", "#8B5E"],
    ["red", "red"],
    ["", ""],
  ])("reads %j as %j", (text, color) => {
    expect(completeHex(text, true)).toBe(color);
  });

  it("does not finish three digits while someone types six", () => {
    expect(completeHex("#abc", false)).toBe("#abc");
  });
});

describe("homepage color hand-off to the playground", () => {
  it("carries a chosen color through the link and back, for every piece", () => {
    for (const entry of homeCollection()) {
      const href = playgroundHref(entry.id, "#B03A2E");
      expect(href).toBe(`/assets/${entry.id}?${COLOR_PARAM}=b03a2e`);
      const color = colorFromParams(paramsOf(href));
      expect(color).toBe("#b03a2e");
      // The library accepts the transferred value, so the playground renders it.
      const render =
        entry.kind === "icon"
          ? renderIcon(entry.asset, { color: color as string })
          : renderBorder(entry.asset, { color: color as string });
      expect(render.color).toBe("#b03a2e");
    }
  });

  it("links without a color when none or an invalid one is given", () => {
    expect(playgroundHref("kbach-angkor-border")).toBe("/assets/kbach-angkor-border");
    expect(playgroundHref("kbach-angkor-border", "red")).toBe("/assets/kbach-angkor-border");
    expect(playgroundHref("kbach-angkor-border", "#abc")).toBe("/assets/kbach-angkor-border");
  });

  it("accepts the color with or without a leading #", () => {
    expect(colorFromParams(new URLSearchParams("color=8B5E34"))).toBe("#8b5e34");
    expect(colorFromParams(new URLSearchParams("color=%238b5e34"))).toBe("#8b5e34");
  });

  it("ignores missing, malformed or unsafe values so the asset default is used", () => {
    for (const query of [
      "",
      "color=",
      "color=red",
      "color=12345",
      "color=1234567",
      "color=zzzzzz",
      "color=8b5e34;background:url(x)",
      "color=javascript:alert(1)",
    ]) {
      expect(colorFromParams(new URLSearchParams(query))).toBeNull();
    }
  });
});

it("restores valid editor sizes and rejects unsupported values", () => {
  for (const entry of homeCollection()) {
    const bounds = entry.kind === "icon" ? entry.asset.size : entry.asset.motifSize;
    const size = entry.kind === "icon" ? 128 : 36.5;
    expect(sizeFromParams(new URLSearchParams("size=" + size), entry)).toBe(size);
    for (const params of ["size=0", "size=Infinity", "size=-3", "size=90000", ""]) {
      expect(sizeFromParams(new URLSearchParams(params), entry)).toBe(bounds.default);
    }
  }
});

describe("links from the catalog wall", () => {
  it("keeps the search and adds the color chosen for the wall", () => {
    expect(assetHref("romduol", "", null)).toBe("/assets/romduol");
    expect(assetHref("romduol", "category=icon", null)).toBe("/assets/romduol?category=icon");
    const href = assetHref("romduol", "q=leaf&color=000000", "#B03A2E");
    expect(paramsOf(href).get("q")).toBe("leaf");
    expect(colorFromParams(paramsOf(href))).toBe("#b03a2e");
    expect(assetHref("romduol", "", "red")).toBe("/assets/romduol");
  });
});
