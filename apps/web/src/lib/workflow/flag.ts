/**
 * Whether the local workflow demonstration (studio screens, role switcher and
 * demo records in the public catalog) is available.
 *
 * On in development (`next dev`). Off in a production build unless it is
 * built with NEXT_PUBLIC_DEMO_WORKFLOW=true, so the production visitor
 * experience never shows the role switcher.
 */
export const DEMO_WORKFLOW_ENABLED =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_WORKFLOW === "true";
