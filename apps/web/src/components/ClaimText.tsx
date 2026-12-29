import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { type CulturalClaim } from "../lib/claims";
import { OriginalText } from "./OriginalText";

/** One cultural claim with what it rests on. A missing part is named, never hidden. */
export function ClaimText({
  claim,
  children,
}: {
  readonly claim: CulturalClaim;
  readonly children?: ReactNode;
}) {
  const t = useTranslations("catalog.claim");
  const kinds = useTranslations("workflow.claimKind");
  const original = (value: string) => () =>
    value ? <OriginalText>{value}</OriginalText> : t("notGiven");
  return (
    <div className="grid gap-1">
      <p>{claim.statement ? <OriginalText>{claim.statement}</OriginalText> : t("noStatement")}</p>
      <p className="text-caption text-fg-muted">
        {t.rich("scope", {
          kind: claim.kind === "" ? t("noKind") : kinds(claim.kind),
          text: original(claim.scope),
        })}
      </p>
      <p className="text-caption text-fg-muted">
        {t.rich("source", { text: original(claim.source) })}
      </p>
      {children}
    </div>
  );
}
