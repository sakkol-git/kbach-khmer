import { useTranslations } from "next-intl";
import { NOTICE, cx } from "../../../components/ui";

/** What a visitor must know before using any study. */
export function StudyNotice() {
  const t = useTranslations("docs.studies");
  return (
    <div className={cx(NOTICE, "mb-8")} role="note">
      <strong>{t("notReviewed")}</strong>
      <span>{t("notReviewedText")}</span>
    </div>
  );
}
