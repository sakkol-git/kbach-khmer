import { describe, expect, it } from "vitest";
import type { StudioRole, StudioSession } from "../api/client";
import { canOpen, onlyManagesTeam, visibleViews } from "./studio";

function session(...roles: StudioRole[]): StudioSession {
  return {
    mode: "simulator",
    member: roles.length ? { id: "test", displayName: "Test", active: true, roles } : null,
    identities: [],
  };
}

describe("Studio navigation", () => {
  it("restricts direct links, queues and admin actions to assigned roles", () => {
    const author = session("DESIGNER", "PUBLISHER");
    expect(visibleViews(author).map((view) => view.id)).toEqual(["designer", "publisher"]);
    expect(canOpen(author, "/studio/designer/new")).toBe(true);
    expect(canOpen(author, "/studio/publish/icon")).toBe(true);
    expect(canOpen(author, "/studio/review/icon/2")).toBe(false);
    expect(canOpen(author, "/studio/team")).toBe(false);
    expect(canOpen(author, "/studio/designer-private")).toBe(false);
    expect(canOpen(session("REVIEWER"), "/studio/review/icon/2")).toBe(true);
    expect(canOpen(session("REVIEWER"), "/studio/cultural-review/icon")).toBe(false);
    expect(canOpen(session("CULTURAL_REVIEWER"), "/studio/cultural-review/icon")).toBe(true);
    expect(canOpen(session("CULTURAL_REVIEWER"), "/studio/review/icon/2")).toBe(false);
  });

  it("gives a demo's test accounts the same access as the simulator's", () => {
    const reviewer = { ...session("REVIEWER"), mode: "demo" } as const;
    expect(canOpen(reviewer, "/studio/review/icon/2")).toBe(true);
    expect(canOpen(reviewer, "/studio/publish")).toBe(false);
    expect(canOpen({ ...session("ADMIN"), mode: "demo" }, "/studio/team")).toBe(true);
    expect(canOpen({ ...session(), mode: "demo" }, "/studio")).toBe(false);
  });

  it("does not implicitly grant workflow access to an administrator", () => {
    const admin = session("ADMIN");
    expect(onlyManagesTeam(admin)).toBe(true);
    expect(onlyManagesTeam(session("ADMIN", "DESIGNER"))).toBe(false);
    expect(visibleViews(admin)).toEqual([]);
    expect(canOpen(admin, "/studio/team")).toBe(true);
    expect(canOpen(admin, "/studio")).toBe(true);
    expect(canOpen(admin, "/studio/publish")).toBe(false);
  });

  it("keeps the old development workflow separate from disabled or signed-out Studio", () => {
    const signedOut = session();
    expect(canOpen(signedOut, "/studio")).toBe(false);
    expect(visibleViews({ ...signedOut, mode: "disabled" })).toEqual([]);
    expect(visibleViews({ ...signedOut, mode: "local" })).toHaveLength(4);
    expect(canOpen({ ...signedOut, mode: "local" }, "/studio/team")).toBe(false);
  });
});
