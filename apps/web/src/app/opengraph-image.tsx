import { BORDERS } from "../lib/catalog";
import { SHARE_SIZE, shareImage } from "../lib/share-image";

export const alt = "KhmerCanvas: Khmer design for the web, above a geometric sample border";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  const [entry] = BORDERS;
  if (!entry) throw new Error("The catalog is empty.");
  return shareImage({
    title: "Khmer design\nfor the web",
    note: "Pre-release, geometric samples",
    entry,
    color: entry.asset.color.default,
  });
}
