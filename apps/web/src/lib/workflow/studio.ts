import { hasTestAccounts, type StudioRole, type StudioSession } from "../api/client";
import { WORKFLOW_VIEWS, type WorkflowRole } from "./model";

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

/** An administrator with no part in the workflow. Studio is only the team page for them. */
export function onlyManagesTeam(session: StudioSession): boolean {
  return canManageTeam(session) && visibleViews(session).length === 0;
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
