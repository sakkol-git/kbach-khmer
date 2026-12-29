import { NOTICE, cx } from "../../../components/ui";

/** What a visitor must know before using any study. */
export function StudyNotice() {
  return (
    <div className={cx(NOTICE, "mb-8")} role="note">
      <strong>Not reviewed</strong>
      <span>
        An AI made these drawings from published names and descriptions. No Khmer artist or
        specialist has checked them. Use them to test the library, and do not present them as
        authentic Khmer artwork.
      </span>
    </div>
  );
}
