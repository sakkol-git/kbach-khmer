import { hasTestAccounts, type StudioRole, type StudioSession } from "../api/client";
import { WORKFLOW_VIEWS, type WorkflowRole } from "./model";

export const ROLE_NAMES: Record<StudioRole, string> = {
  DESIGNER: "Designer",
  REVIEWER: "Reviewer",
  CULTURAL_REVIEWER: "Cultural reviewer",
  PUBLISHER: "Publisher",
  ADMIN: "Administrator",
};

const WORKFLOW_ROLES: Record<WorkflowRole, StudioRole> = {
  designer: "DESIGNER",
  reviewer: "REVIEWER",
  "cultural-reviewer": "CULTURAL_REVIEWER",
  publisher: "PUBLISHER",
};

/** Navigation hints only. Spring checks every operation, including ownership. */
export function visibleViews(session: StudioSession) {
  return WORKFLOW_VIEWS.filter(
    ({ id }) =>
      session.mode === "local" ||
      (hasTestAccounts(session) &&
        session.member?.active &&
        session.member.roles.includes(WORKFLOW_ROLES[id])),
  );
}

export function canManageTeam(session: StudioSession): boolean {
  return (
    hasTestAccounts(session) && !!session.member?.active && session.member.roles.includes("ADMIN")
  );
}

export function canOpen(session: StudioSession, path: string): boolean {
  if (path === "/studio")
    return session.mode === "local" || visibleViews(session).length > 0 || canManageTeam(session);
  if (path === "/studio/team") return canManageTeam(session);
  return visibleViews(session).some(({ href }) => path === href || path.startsWith(`${href}/`));
}
