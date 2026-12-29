import { renderDrawing } from "kbach-khmer";
import { STUDIES, findStudy } from "../../../../../lib/studies";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return STUDIES.map(({ record }) => ({ id: record.id }));
}

/** The drawing of one study as an SVG image. A border is one repeat unit. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const study = findStudy((await params).id);
  if (!study) return new Response(null, { status: 404 });
  const { svg } = renderDrawing(study.drawing, { color: study.record.color });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
