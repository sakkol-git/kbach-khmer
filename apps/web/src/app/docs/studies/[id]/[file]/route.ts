import { DRAWING_FILES, drawingFile } from "../../../../../lib/drawing-files";
import { STUDIES } from "../../../../../lib/studies";
import { studyEntry } from "../../../../../lib/study-entries";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return STUDIES.flatMap(({ record }) => DRAWING_FILES.map((file) => ({ id: record.id, file })));
}

/** The drawings of one study as SVG files, made when the website is built. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  const entry = studyEntry(id);
  const svg = entry && drawingFile(entry, file);
  if (!svg) return new Response(null, { status: 404 });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
