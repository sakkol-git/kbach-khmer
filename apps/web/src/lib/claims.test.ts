import { describe, expect, it } from "vitest";
import { khmerParts, langOf } from "./claims";

const NAME = "ក្បាច់ត្របកឈូក";

describe("the language of a text", () => {
  it("is the one with the most letters", () => {
    expect(langOf(NAME)).toBe("km");
    expect(langOf(`${NAME} (npm)`)).toBe("km");
    expect(langOf("Lotus petal")).toBeUndefined();
    expect(langOf(`The Khmer name ${NAME} is recorded for a lotus petal pattern.`)).toBeUndefined();
  });

  it("finds the Khmer words in an English text, and loses nothing", () => {
    const text = `The names ${NAME} ${NAME} and (${NAME}).`;
    const parts = khmerParts(text);
    expect(parts.join("")).toBe(text);
    expect(parts.filter((_, index) => index % 2)).toEqual([`${NAME} ${NAME}`, NAME]);
    expect(khmerParts("Lotus petal")).toEqual(["Lotus petal"]);
  });
});
