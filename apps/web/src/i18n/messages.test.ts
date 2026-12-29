import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { loadMessages, withFallback } from "./messages";

describe("loading messages", () => {
  it("fills missing Khmer text from English, at every level", () => {
    const english = { a: "A", group: { b: "B", c: "C" } };
    expect(withFallback(english, { group: { c: "គ" } })).toEqual({
      a: "A",
      group: { b: "B", c: "គ" },
    });
    expect(english.group.c).toBe("C");
  });

  it("gives Khmer every key that English has", async () => {
    const [en, km] = [await loadMessages("en"), await loadMessages("km")];
    expect(Object.keys(km.shell)).toEqual(Object.keys(en.shell));
    expect(km.shell.nav.catalog).not.toBe(en.shell.nav.catalog);
  });

  it("works with next-intl", async () => {
    const t = createTranslator({ locale: "km", messages: await loadMessages("km") });
    expect(t("shell.nav.docs")).toBe("ឯកសារ");
    expect(t("shell.skipToContent")).toBe("Skip to content");
  });
});
