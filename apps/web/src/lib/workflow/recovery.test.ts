import { afterEach, expect, it, vi } from "vitest";
import { readUnsaved } from "./recovery";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("offers the notes of an older copy as an unfinished claim", () => {
  const kept = { kind: "icon", id: "x", revision: 1, savedAt: "2026-12-29T00:00:00Z" };
  const fields = { nameEn: "Gate", culturalNotes: "Older note." };
  const storage = { getItem: () => JSON.stringify({ ...kept, fields }) };
  vi.stubGlobal("window", { sessionStorage: storage, localStorage: storage });

  const read = readUnsaved("new")?.fields;
  expect(read).toMatchObject({
    nameEn: "Gate",
    permissionEvidence: "",
    culturalClaims: [{ kind: "", statement: "Older note.", source: "", scope: "" }],
  });
  expect(read).not.toHaveProperty("culturalNotes");
});
