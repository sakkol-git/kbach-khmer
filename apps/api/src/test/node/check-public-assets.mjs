// Reads a /api/public/assets page from stdin and checks every entry with the
// library's own validator and renderer. Prints {ok, results} or {ok:false, error}.
//   node check-public-assets.mjs <path to packages/kbach-khmer/dist/index.js>

import { pathToFileURL } from "node:url";

const library = await import(pathToFileURL(process.argv[2]).href);
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const page = JSON.parse(Buffer.concat(chunks).toString("utf8"));

try {
  const results = page.items.map((entry) => {
    const asset = entry.asset;
    if (asset.kind === "icon") {
      library.validateIconAsset(asset);
      const icon = library.renderIcon(asset, { size: 32 });
      return {
        id: entry.id,
        kind: asset.kind,
        svg: icon.svg.length,
        provenance: asset.provenance.kind,
      };
    }
    if (asset.kind === "repeating-pattern") {
      library.validatePatternAsset(asset);
      library.renderPattern(asset);
      const file = library.exportPatternSvg(asset, { width: 240, height: 160 });
      return {
        id: entry.id,
        kind: asset.kind,
        svg: file.svg.length,
        provenance: asset.provenance.kind,
      };
    }
    if (asset.kind === "loader") {
      library.validateLoaderAsset(asset);
      return {
        id: entry.id,
        kind: asset.kind,
        svg: library.renderLoader(asset).svg.length,
        provenance: asset.provenance.kind,
      };
    }
    library.validateBorderAsset(asset);
    library.renderBorder(asset);
    const file = library.exportBorderSvg(asset, { width: 240 });
    return {
      id: entry.id,
      kind: asset.kind,
      svg: file.svg.length,
      tiles: file.tileCount,
      provenance: asset.provenance.kind,
    };
  });
  process.stdout.write(JSON.stringify({ ok: true, results }));
} catch (error) {
  process.stdout.write(JSON.stringify({ ok: false, error: `${error.name}: ${error.message}` }));
}
