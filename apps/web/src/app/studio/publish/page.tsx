import { studioTitle } from "../title";
import { PublishQueue } from "./PublishScreens";

export const generateMetadata = studioTitle("publishQueue");

export default function PublishQueuePage() {
  return <PublishQueue />;
}
