import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  renderLoader,
  validateLoaderAsset,
  type LoaderAsset,
} from "../src/index.js";
import { devLoader } from "./fixtures/dev-loader.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests write wrong values on purpose
type Loose = any;

function mutated(mutate: (asset: Loose) => void): LoaderAsset {
  const copy: Loose = structuredClone(devLoader);
  mutate(copy);
  return copy as LoaderAsset;
}

function expectError(fn: () => unknown, code: string, path: string): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(KbachKhmerError);
    expect(error).toMatchObject({ code, path });
    return;
  }
  throw new Error(`expected ${code} at ${path}, but nothing was thrown`);
}

describe("renderLoader without a value", () => {
  it("renders the asset defaults", () => {
    const result = renderLoader(devLoader);
    expect(result).toMatchObject({
      assetId: "dev-loader",
      revision: "dev-1",
      color: "#8b5e34",
      size: 80,
      width: 80,
      height: 40,
      duration: 2000,
      value: null,
      fileName: "dev-loader_dev-1_80px.svg",
    });
    expect(result.svg).toContain('width="80" height="40" viewBox="0 0 40 20" aria-hidden="true"');
    expect(result.dataUrl).toBe(`url("data:image/svg+xml,${encodeURIComponent(result.svg)}")`);
  });

  it("applies size, color and duration", () => {
    const { svg, height } = renderLoader(devLoader, {
      size: 33,
      color: "#1A2B3C",
      duration: 1500,
    });
    expect(height).toBe(16.5);
    expect(svg).toContain("--kbach-duration:1500ms");
    expect(svg.match(/fill="#1a2b3c"/g)).toHaveLength(4);
    expect(svg).not.toContain("#8b5e34");
  });

  it("moves with CSS alone: no ids, scripts, references or SMIL", () => {
    const { svg } = renderLoader(devLoader);
    expect(svg).not.toMatch(/\bid=|<script|href|url\(|<animate|\son[a-z]+=/i);
    for (const type of ["turn", "run", "swing", "grow", "shift", "fade", "trail"]) {
      expect(svg.split(`@keyframes kbach-${type}{`)).toHaveLength(2);
      expect(svg).toContain(`animation:kbach-${type} `);
    }
  });

  it("writes only the rules it needs", () => {
    const { svg } = renderLoader(mutated((a) => (a.parts = a.parts.slice(0, 2))));
    expect(svg).toContain("@keyframes kbach-trail{");
    expect(svg).not.toContain("@keyframes kbach-turn{");
  });

  it("starts parts inside their movement and divides the cycle", () => {
    const { svg } = renderLoader(devLoader);
    expect(svg).toContain(
      "animation:kbach-shift calc(var(--kbach-duration)/2) ease-in-out calc(var(--kbach-duration)*-0.25) infinite",
    );
    expect(svg).toContain("--a:-720deg;transform-origin:30px 6px;animation:kbach-turn");
  });

  it("nests the motions of a part, the first one innermost", () => {
    const { svg } = renderLoader(devLoader);
    expect(svg).toMatch(
      /<g style="[^"]*kbach-turn [^"]*"><g style="[^"]*kbach-swing [^"]*"><g style="[^"]*kbach-grow [^"]*"><path /,
    );
  });

  it("repeats a running part over the width, with one more on the side it comes from", () => {
    const starts = (asset: LoaderAsset) =>
      [...renderLoader(asset).svg.matchAll(/M(-?\d+) 15L/g)].map(([, x]) => Number(x));
    expect(starts(devLoader)).toEqual([0, 16, 32, 48]);
    const right = mutated((a) => (a.parts[3].motions[0].direction = "right"));
    expect(starts(right)).toEqual([-16, 0, 16, 32]);
    expect(renderLoader(right).svg).toContain("--a:16px;animation:kbach-run");
  });

  it("rests for people who asked for less motion", () => {
    const { svg } = renderLoader(devLoader);
    expect(svg).toContain(
      "@media (prefers-reduced-motion:reduce){.kbach-loader g{animation:none!important}",
    );
  });

  it("is deterministic", () => {
    expect(renderLoader(devLoader)).toEqual(renderLoader(structuredClone(devLoader)));
  });
});

describe("renderLoader with a value", () => {
  const opacities = (value: number) =>
    [...renderLoader(devLoader, { value }).svg.matchAll(/<g opacity="([^"]+)"/g)].map(([, o]) =>
      Number(o),
    );

  it("fills the steps in order and stands still", () => {
    expect(opacities(0)).toEqual([0.2, 0.2]);
    expect(opacities(25)).toEqual([0.6, 0.2]);
    expect(opacities(50)).toEqual([0.2]);
    expect(opacities(100)).toEqual([]);
    const { svg, value, fileName } = renderLoader(devLoader, { value: 25 });
    expect(svg).not.toMatch(/<style|animation/);
    expect(value).toBe(25);
    expect(fileName).toBe("dev-loader_dev-1_80px_25pct.svg");
  });

  it("says the progress to assistive technology when it has a label", () => {
    const known = renderLoader(devLoader, { value: 25, label: 'Files & "more"' }).svg;
    expect(known).toContain(
      'role="progressbar" aria-label="Files &amp; &quot;more&quot;" aria-valuemin="0" aria-valuemax="100" aria-valuenow="25"',
    );
    expect(known).not.toContain("aria-hidden");
    const unknown = renderLoader(devLoader, { label: "Loading" }).svg;
    expect(unknown).toContain('role="progressbar" aria-label="Loading"');
    expect(unknown).not.toContain("aria-valuenow");
  });

  it("refuses a value it cannot show", () => {
    for (const value of [-1, 101, NaN, "50" as unknown as number]) {
      expectError(() => renderLoader(devLoader, { value }), "INVALID_OPTION", "options.value");
    }
    const noSteps = mutated((a) => a.parts.forEach((part: Loose) => (part.step = false)));
    expectError(() => renderLoader(noSteps, { value: 5 }), "INVALID_OPTION", "options.value");
    expect(renderLoader(noSteps).value).toBeNull();
  });
});

describe("loader options and definitions", () => {
  it("refuses wrong options", () => {
    const wrong: [Loose, string, string][] = [
      [{ size: 15 }, "INVALID_OPTION", "options.size"],
      [{ size: 20.5 }, "INVALID_OPTION", "options.size"],
      [{ duration: 999 }, "INVALID_OPTION", "options.duration"],
      [{ duration: "2s" }, "INVALID_OPTION", "options.duration"],
      [{ color: "red" }, "INVALID_OPTION", "options.color"],
      [{ label: " " }, "INVALID_OPTION", "options.label"],
      [{ speed: 2 }, "UNKNOWN_OPTION", "options.speed"],
    ];
    for (const [options, code, path] of wrong) {
      expectError(() => renderLoader(devLoader, options), code, path);
    }
  });

  it("returns a valid definition as it is", () => {
    expect(validateLoaderAsset(devLoader)).toBe(devLoader);
  });

  it("refuses wrong definitions", () => {
    const wrong: [(asset: Loose) => void, string][] = [
      [(a) => (a.kind = "icon"), "asset.kind"],
      [(a) => (a.area.width = 0), "asset.area.width"],
      [(a) => (a.parts = []), "asset.parts"],
      [(a) => (a.parts = Array(65).fill(a.parts[0])), "asset.parts"],
      [(a) => a.parts.forEach((p: Loose) => (p.motions = [])), "asset.parts"],
      [(a) => (a.parts[1].step = false), "asset.parts"],
      [(a) => (a.parts[0].step = "yes"), "asset.parts[0].step"],
      [(a) => (a.parts[0].shapes[0].x = 39), "asset.parts[0].shapes[0]"],
      [(a) => (a.parts[0].motions[0].type = "toString"), "asset.parts[0].motions[0].type"],
      [(a) => (a.parts[0].motions[0].from = 2), "asset.parts[0].motions[0].from"],
      [(a) => (a.parts[0].motions[0].phase = 1.5), "asset.parts[0].motions[0].phase"],
      [(a) => (a.parts[0].motions[0].css = "x"), "asset.parts[0].motions[0].css"],
      [(a) => (a.parts[2].motions[2].turns = 0.5), "asset.parts[2].motions[2].turns"],
      [(a) => (a.parts[2].motions[0].center = [30]), "asset.parts[2].motions[0].center"],
      [(a) => (a.parts[3].motions[0].direction = "up"), "asset.parts[3].motions[0].direction"],
      [(a) => (a.parts[3].motions[0].distance = 0.1), "asset.parts[3].motions[0].distance"],
      [(a) => (a.duration.min = 100), "asset.duration.min"],
      [(a) => (a.size.max = 5000), "asset.size.max"],
      [(a) => (a.review.status = "approved"), "asset.review.status"],
    ];
    for (const [mutate, path] of wrong) {
      expectError(() => validateLoaderAsset(mutated(mutate)), "INVALID_ASSET", path);
    }
    expectError(
      () => validateLoaderAsset(mutated((a) => (a.schemaVersion = 2))),
      "UNSUPPORTED_SCHEMA_VERSION",
      "asset.schemaVersion",
    );
  });

  it("refuses more than three flashes a second at the shortest duration", () => {
    const flashing = (times: number) => mutated((a) => (a.parts[1].motions[0].times = times));
    expect(validateLoaderAsset(flashing(2))).toBeTruthy();
    expectError(
      () => validateLoaderAsset(flashing(3)),
      "INVALID_ASSET",
      "asset.parts[1].motions[0].times",
    );
  });
});
