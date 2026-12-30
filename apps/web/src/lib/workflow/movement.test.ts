import { readFileSync } from "node:fs";
import { TECHNICAL_LIMITS } from "kbach-khmer";
import { importSvg, withMovement } from "kbach-khmer-svg-import";
import { describe, expect, it } from "vitest";
import {
  MOTION_TYPES,
  fieldValue,
  middle,
  motionFields,
  newMotion,
  partShapes,
  tryLoader,
  withField,
  type LoaderArtwork,
} from "./movement";

const file = readFileSync(
  new URL("../../../public/samples/sample-loader.svg", import.meta.url),
  "utf8",
);
const result = importSvg(file, { kind: "loader" });
if (!result.ok) throw new Error("The sample loader does not import.");
const artwork = result.artwork as unknown as LoaderArtwork;
const area = artwork.drawing;
const [first, ...rest] = artwork.movement.parts;

const moving = (motion: ReturnType<typeof newMotion>): LoaderArtwork => ({
  ...artwork,
  movement: { ...artwork.movement, parts: [{ ...first!, motions: [motion] }, ...rest] },
});

describe("setting a loader's movement", () => {
  it("finds the middle of each part", () => {
    expect(partShapes(artwork).map(middle)).toEqual([
      [16, 16],
      [48, 16],
      [80, 16],
    ]);
  });

  it.each(MOTION_TYPES)("starts “%s” with numbers the library and the importer accept", (type) => {
    const motion = newMotion(type, [16, 16], area);
    expect(tryLoader(moving(motion), "#326453")).not.toBeNull();
    const { duration } = artwork.movement;
    const parts = moving(motion).movement.parts;
    const again = importSvg(withMovement(file, { duration: duration.default, parts }), {
      kind: "loader",
    });
    expect(again.ok && again.artwork.movement?.parts[0]?.motions).toEqual([motion]);
  });

  it.each(MOTION_TYPES)("offers the numbers of “%s” within the library's range", (type) => {
    const motion = newMotion(type, [16, 16], area);
    for (const { key, min, max } of motionFields(type, area)) {
      expect(fieldValue(withField(motion, key, max), key)).toBe(max);
      // A light may not flash more than three times a second, and a turn of 0 is none.
      const limited = key === "times" && (type === "fade" || type === "trail");
      if (!limited)
        expect(tryLoader(moving(withField(motion, key, max)), "#326453")).not.toBeNull();
      expect(tryLoader(moving(withField(motion, key, min)), "#326453")).not.toBeNull();
      expect(tryLoader(moving(withField(motion, key, max + 1)), "#326453")).toBeNull();
    }
    expect(motionFields("run", area)[0]?.min).toBe(area.width / TECHNICAL_LIMITS.maxLoaderRepeats);
  });

  it("refuses a loader in which nothing moves", () => {
    const parts = artwork.movement.parts.map((part) => ({ ...part, motions: [] }));
    const still = { ...artwork, movement: { ...artwork.movement, parts } };
    expect(tryLoader(still, "#326453")).toBeNull();
  });
});
