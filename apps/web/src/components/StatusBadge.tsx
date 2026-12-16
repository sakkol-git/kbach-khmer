import type { AssetReviewStatus } from "kbach-khmer";
import { badgeClass } from "./ui";

const TEXT: Record<AssetReviewStatus, string> = {
  approved: "Culturally verified",
  "not-reviewed": "No cultural review",
};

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
        {TEXT[status]}
      </span>
      {fixture ? <span className={badgeClass()}>Sample asset</span> : null}
    </span>
  );
}
