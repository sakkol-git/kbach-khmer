import type { ReactNode } from "react";
import { CLAIM_KINDS, langOf, type CulturalClaim } from "../lib/claims";

/** One cultural claim with what it rests on. A missing part is named, never hidden. */
export function ClaimText({
  claim,
  children,
}: {
  readonly claim: CulturalClaim;
  readonly children?: ReactNode;
}) {
  const kind = CLAIM_KINDS.find(({ id }) => id === claim.kind);
  return (
    <div className="grid gap-1">
      <p lang={langOf(claim.statement)} className="whitespace-pre-wrap">
        {claim.statement || "No statement"}
      </p>
      <p className="text-caption text-fg-muted">
        {kind?.label ?? "Type not chosen"}. Applies to:{" "}
        <span lang={langOf(claim.scope)}>{claim.scope || "not given"}</span>
      </p>
      <p className="text-caption text-fg-muted">
        Source: <span lang={langOf(claim.source)}>{claim.source || "not given"}</span>
      </p>
      {children}
    </div>
  );
}
