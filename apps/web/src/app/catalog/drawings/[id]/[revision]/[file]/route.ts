import { getPublicAsset } from "../../../../../../lib/api/public";
import { drawingFile } from "../../../../../../lib/drawing-files";

export const dynamic = "force-dynamic";

/**
 * A published revision never changes, so its files can be kept. One day, not
 * forever, limits how long a file outlives a piece that is no longer public.
 */
const KEEP = "public, max-age=86400, s-maxage=86400";

/** The drawings of one published revision as SVG files. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; revision: string; file: string }> },
) {
  const { id, revision, file } = await params;
  const missing = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  try {
    const entry = await getPublicAsset(id);
    const svg = entry?.publication?.revision === revision ? drawingFile(entry, file) : null;
    if (!svg) return missing(404);
    return new Response(svg, {
      headers: { "Content-Type": "image/svg+xml", "Cache-Control": KEEP },
    });
  } catch {
    return missing(502);
  }
}
