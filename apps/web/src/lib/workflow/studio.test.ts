import { describe, expect, it } from "vitest";
import type { StudioRole, StudioSession } from "../api/client";
import { canOpen, onlyManagesTeam, visibleViews } from "./studio";

function session(...roles: StudioRole[]): StudioSession {
  return {
    mode: "meakea",
    member: roles.length ? { id: "test", displayName: "Test", active: true, roles } : null,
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

  it("gives a person from MEAKEA only what their roles allow", () => {
    const designer = session("DESIGNER");
    expect(visibleViews(designer).map((view) => view.id)).toEqual(["designer"]);
    expect(canOpen(designer, "/studio/review")).toBe(false);
    expect(canOpen(session("ADMIN"), "/studio/team")).toBe(true);
    expect(canOpen(session(), "/studio")).toBe(false);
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

  it("shows nothing while Studio is disabled or nobody is signed in", () => {
    const signedOut = session();
    expect(canOpen(signedOut, "/studio")).toBe(false);
    expect(visibleViews({ ...signedOut, mode: "disabled" })).toEqual([]);
    expect(visibleViews(signedOut)).toEqual([]);
    expect(canOpen({ ...signedOut, mode: "disabled" }, "/studio/team")).toBe(false);
  });
});
