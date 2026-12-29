import { DEFAULT_COLOR } from "../lib/artwork";
import { SHARE_SIZE, shareImage } from "../lib/share-image";
import { homeBorder } from "../lib/study-entries";

export const alt = "KhmerCanvas: Khmer design for the web, above an unreviewed ornament study";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  const entry = homeBorder();
  return shareImage({
    title: "Khmer design\nfor the web",
    note: "Pre-release, unreviewed studies",
    entry,
    color: DEFAULT_COLOR,
  });
}
