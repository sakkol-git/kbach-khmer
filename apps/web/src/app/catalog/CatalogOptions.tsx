import { useTranslations } from "next-intl";
import { Link } from "../../components/Link";
import { useId } from "react";
import { ColorDots, OwnColorDot } from "../../components/ColorPresets";
import { cx } from "../../components/ui";
import { DEFAULT_COLOR } from "../../lib/artwork";
import { DEMO_SITE } from "../../lib/api/config";
import { REVIEWED_KEY, type ReviewFilter } from "../../lib/catalog";

const REVIEWS = ["all", "approved", "not-reviewed"] as const;

/** One choice out of a few, on the same rail as the documentation's contents. */
function Choice<T extends string>({
  title,
  options,
  value,
  onChoose,
}: {
  readonly title: string;
  readonly options: readonly (readonly [value: T, label: string])[];
  readonly value: T;
  readonly onChoose: (value: T) => void;
}) {
  const id = useId();
  return (
    <section>
      <h2 id={id} className="mb-3 text-small">
        {title}
      </h2>
      <ul className="rail" aria-labelledby={id}>
        {options.map(([option, label]) => (
          <li key={option}>
            <button type="button" aria-pressed={option === value} onClick={() => onChoose(option)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How every piece looks, and which cultural review it needs to have. */
export function CatalogOptions({
  color,
  onColor,
  drawings,
  onDrawings,
  still,
  onStill,
  review,
  onReview,
  counts,
}: {
  readonly color: string;
  readonly onColor: (color: string) => void;
  readonly drawings: boolean;
  readonly onDrawings: (drawings: boolean) => void;
  /** Whether loaders stand still, or `null` when none are shown. */
  readonly still: boolean | null;
  readonly onStill: (still: boolean) => void;
  readonly review: ReviewFilter;
  readonly onReview: (review: ReviewFilter) => void;
  readonly counts: Record<ReviewFilter, number> | null;
}) {
  const t = useTranslations("catalog");
  const colorTitle = useId();
  const reviewLabels: Record<ReviewFilter, string> = {
    all: t("filter.any"),
    approved: DEMO_SITE ? t(REVIEWED_KEY) : t("filter.verified"),
    "not-reviewed": t("filter.notReviewed"),
  };
  // A choice without pieces leads nowhere, and neither does one that has them all.
  const reviews = REVIEWS.filter(
    (option) =>
      option === "all" ||
      option === review ||
      !counts ||
      (counts[option] > 0 && counts[option] < counts.all),
  );
  return (
    <div className="grid gap-8">
      <Choice
        title={t("wall.view")}
        options={[
          ["finished", t("wall.finished")],
          ["drawing", t("wall.drawing")],
        ]}
        value={drawings ? "drawing" : "finished"}
        onChoose={(view) => onDrawings(view === "drawing")}
      />
      {still !== null && (
        <Choice
          title={t("wall.movement")}
          options={[
            ["moving", t("wall.moving")],
            ["still", t("wall.still")],
          ]}
          value={still ? "still" : "moving"}
          onChoose={(movement) => onStill(movement === "still")}
        />
      )}
      <section aria-labelledby={colorTitle}>
        <div className="mb-1 flex items-center justify-between gap-4 text-small">
          <h2 id={colorTitle} className="text-small">
            {t("wall.color")}
          </h2>
          {/* Keeps its place, so the dots below do not move when it appears. */}
          <button
            type="button"
            className={cx(
              "touch-area cursor-pointer text-fg-muted hover:text-fg",
              color === DEFAULT_COLOR && "invisible",
            )}
            onClick={() => onColor(DEFAULT_COLOR)}
          >
            {t("wall.reset")}
          </button>
        </div>
        <ColorDots color={color} onPick={onColor} />
        <OwnColorDot color={color} onPick={onColor} label={t("wall.custom")} named />
      </section>
      {reviews.length > 1 && (
        <Choice
          title={t("filter.review")}
          options={reviews.map((option) => [option, reviewLabels[option]] as const)}
          value={review}
          onChoose={onReview}
        />
      )}
      <Link href="/docs#catalog" className="w-fit text-small text-fg-muted hover:text-fg">
        {t("usePackage")}
      </Link>
    </div>
  );
}
