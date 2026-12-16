import type { AssetReviewStatus } from "kbach-khmer";
import { Label } from "./LanguagePreview";
import { badgeClass } from "./ui";

export function StatusBadge({
  status,
  fixture = false,
}: {
  readonly status: AssetReviewStatus;
  readonly fixture?: boolean;
}) {
  return (
    <span className="inline-flex flex-wrap gap-2">
      <span className={badgeClass(status === "approved" ? "success" : "warning")}>
        {status === "not-reviewed" ? <Label id="No cultural review" /> : "Culturally verified"}
      </span>
      {fixture ? <span className={badgeClass()}>Sample asset</span> : null}
    </span>
  );
}
