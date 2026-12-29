import { useTranslations } from "next-intl";
import type { DrawingParts } from "../lib/drawing-view";

/** For example "2 shapes, 5 points, 8 curve handles". */
export function useDrawingSummary() {
  const t = useTranslations("catalog.drawing");
  return ({ counts }: DrawingParts) =>
    counts.handles > 0 ? t("summaryCurves", counts) : t("summary", counts);
}
