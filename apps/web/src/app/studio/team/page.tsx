import { studioTitle } from "../title";
import { TeamMembers } from "./TeamMembers";

export const generateMetadata = studioTitle("team");

export default function TeamPage() {
  return <TeamMembers />;
}
