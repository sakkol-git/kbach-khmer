import { studioTitle } from "../title";
import { CulturalQueue } from "./CulturalReviewScreens";

export const generateMetadata = studioTitle("culturalQueue");

export default function CulturalQueuePage() {
  return <CulturalQueue />;
}
