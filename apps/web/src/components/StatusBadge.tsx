import type { AssetReviewStatus } from "kbach-khmer";

const TEXT: Record<AssetReviewStatus, string> = {
  approved: "Approved",
  "not-reviewed": "Not reviewed",
};

export function StatusBadge({
  status,
  fixture = false,
}: {
  readonly status: AssetReviewStatus;
  readonly fixture?: boolean;
}) {
  return (
    <span className="badge-row">
      <span className={status === "approved" ? "badge badge--success" : "badge badge--warning"}>
        {TEXT[status]}
      </span>
      {fixture ? <span className="badge">Development fixture</span> : null}
    </span>
  );
}
