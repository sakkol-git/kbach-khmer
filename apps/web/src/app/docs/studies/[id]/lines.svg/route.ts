import { WALL_HEIGHT } from "../../../../../lib/artwork";
import { lineDrawingSvg } from "../../../../../lib/drawing-view";
import { STUDIES, findStudy } from "../../../../../lib/studies";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return STUDIES.map(({ record }) => ({ id: record.id }));
}

/** How one study is drawn, as an SVG image in black for use as a mask. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const study = findStudy((await params).id);
  if (!study) return new Response(null, { status: 404 });
  const svg = lineDrawingSvg(study.drawing, {
    repeats: study.asset.kind !== "icon",
    height: WALL_HEIGHT,
  });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
