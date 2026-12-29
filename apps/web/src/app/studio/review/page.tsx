import { studioTitle } from "../title";
import { ReviewQueue } from "./ReviewScreens";

export const generateMetadata = studioTitle("reviewQueue");

export default function ReviewQueuePage() {
  return <ReviewQueue />;
}
