import { studioTitle } from "../title";
import { MySubmissions } from "./DesignerScreens";

export const generateMetadata = studioTitle("submissions");

export default function DesignerPage() {
  return <MySubmissions />;
}
