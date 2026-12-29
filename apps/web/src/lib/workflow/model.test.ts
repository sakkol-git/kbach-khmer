import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeApplication } from "../api/client";
import { EMPTY_CLAIM } from "../claims";
import {
  approvalOf,
  EMPTY_FIELDS,
  submissionIssues,
  artworkKey,
  getRevision,
  latestChangeRequest,
  latestRevision,
  nextActor,
  statusText,
  suggestId,
  targetOf,
  type Application,
} from "./model";

const recorded = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../api/recorded/${name}.json`, import.meta.url), "utf8"));

const published: Application = decodeApplication(recorded("published-app"));

describe("workflow helpers on a recorded API record", () => {
  it("targets the exact revision and version the screen loaded", () => {
    expect(targetOf(published)).toEqual({
      assetId: "contract-gate",
      revision: 1,
      expectedVersion: published.version,
    });
    expect(targetOf(published, 7).revision).toBe(7);
  });

  it("finds revisions and decisions", () => {
    expect(latestRevision(published).number).toBe(published.currentRevision);
    expect(getRevision(published, 1)?.status).toBe("published");
    expect(getRevision(published, 2)).toBeUndefined();
    expect(approvalOf(published, 1)?.comment).toBe("Checked at 16 and 24 px.");
    expect(approvalOf(published, 2)).toBeUndefined();
    expect(latestChangeRequest(published)).toBeUndefined();
  });

  it("keys artwork by the stored file's checksum", () => {
    const artwork = latestRevision(published).fields.artwork;
    expect(artworkKey(artwork)).toBe(`sha256:${artwork?.origin.source.sha256}`);
    expect(artworkKey(null)).toBe("none");
  });

  it("names whose step comes next", () => {
    expect(nextActor({ status: "draft" })).toBe("designer");
    expect(nextActor({ status: "changes-requested" })).toBe("designer");
    expect(nextActor({ status: "submitted" })).toBe("reviewer");
    const approved = { status: "approved", culturallyApprovedAt: null } as const;
    const cleared = { status: "approved", culturallyApprovedAt: "2026-12-29T10:00:00Z" } as const;
    expect(nextActor(approved)).toBe("cultural-reviewer");
    expect(statusText(approved)).toBe("Awaiting cultural review");
    expect(nextActor(cleared)).toBe("publisher");
    expect(statusText(cleared)).toBe("Ready to publish");
    expect(nextActor({ status: "published" })).toBeNull();
  });
});

describe("suggestId", () => {
  it("follows the API's ID pattern", () => {
    expect(suggestId("  Gate with Lamp! ")).toBe("gate-with-lamp");
    expect(suggestId("Café door")).toBe("cafe-door");
    expect(suggestId("!!!")).toBe("");
    expect(suggestId("x".repeat(80))).toHaveLength(60);
  });

  it("never suggests an ID reserved for development fixtures", () => {
    expect(suggestId("Dev book")).toBe("asset-dev-book");
    expect(suggestId("dev")).toBe("asset-dev");
  });

  it("marks borders as borders", () => {
    expect(suggestId("Stepped", "horizontal-border")).toBe("stepped-border");
    expect(suggestId("Lotus border", "horizontal-border")).toBe("lotus-border");
  });
});

describe("submission guidance", () => {
  it("reports every missing icon field before a create request", () => {
    expect(Object.keys(submissionIssues("icon", "", EMPTY_FIELDS))).toEqual([
      "artwork",
      "nameEn",
      "id",
      "purpose",
      "creator",
      "source",
      "reuseTerms",
      "permissionEvidence",
    ]);
  });
  it("names the missing part of a claim and ignores a claim without text", () => {
    const claim = { kind: "documented", statement: "S", source: "", scope: "Tests" } as const;
    const issues = submissionIssues("horizontal-border", "x", {
      ...EMPTY_FIELDS,
      culturalClaims: [{ ...EMPTY_CLAIM, kind: "advice" }, claim],
    });
    expect(Object.keys(issues).filter((key) => key.startsWith("culturalClaims"))).toEqual([
      "culturalClaims.2.source",
    ]);
  });
  it("accepts the API's complete icon fields", () => {
    expect(
      submissionIssues(published.kind, published.id, latestRevision(published).fields),
    ).toEqual({});
  });
  it("handles reserved IDs and invalid colors without requiring a border purpose", () => {
    const issues = submissionIssues("horizontal-border", "dev-art", {
      ...EMPTY_FIELDS,
      color: "#ZZZ",
    });
    expect(issues.id).toBeDefined();
    expect(issues.color).toBeDefined();
    expect(issues.purpose).toBeUndefined();
  });
});
