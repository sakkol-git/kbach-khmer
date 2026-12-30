import { LOADERS, loaderFile } from "../../../../lib/loaders";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return LOADERS.map(({ asset }) => ({ file: `${asset.id}.svg` }));
}

/** Each loader as an SVG file that moves by itself, made when the website is built. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const svg = loaderFile((await params).file);
  if (!svg) return new Response(null, { status: 404 });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
