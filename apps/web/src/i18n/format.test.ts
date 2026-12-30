import { describe, expect, it } from "vitest";
import { formatDay, formatLocal, formatUtc } from "./format";

describe("dates", () => {
  it("are written in UTC for visitors anywhere", () => {
    expect(formatUtc("2026-12-30T13:05:09Z", "en")).toMatch(/^Dec 30, 2026, 1:05\sPM UTC$/);
    expect(formatUtc("2026-12-30T13:05:09Z", "km")).toBe("30 ធ្នូ 2026, 13:05 UTC");
    expect(formatUtc("2026-12-30T00:05:09Z", "km")).toBe("30 ធ្នូ 2026, 00:05 UTC");
    expect(formatUtc("some day", "km")).toBe("some day");
  });

  it("are written without a time for a day", () => {
    expect(formatDay("2026-12-30", "en")).toBe("Dec 30, 2026");
    expect(formatDay("2026-12-30", "km")).toBe("30 ធ្នូ 2026");
    expect(formatDay("some day", "en")).toBe("some day");
  });

  it("are written in the reader's own time zone", () => {
    const noon = new Date(2026, 1, 3, 12, 5).toISOString();
    expect(formatLocal(noon, "en")).toBe("3 Feb, 12:05");
    expect(formatLocal(noon, "km")).toBe("3 កុម្ភៈ, 12:05");
  });

  it("use the Khmer month names of the Unicode locale data, which Chrome leaves out", () => {
    const names = new Intl.DateTimeFormat("km", { month: "long", timeZone: "UTC" });
    for (let month = 0; month < 12; month++) {
      const date = new Date(Date.UTC(2026, month, 5));
      expect(formatUtc(date.toISOString(), "km")).toContain(` ${names.format(date)} 2026`);
    }
  });
});
