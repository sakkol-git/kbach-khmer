// Bridge between the Java API and the workspace's JavaScript packages.
//
// The API starts this script with a fixed argument list (never through a
// shell) and writes the input to stdin. It prints exactly one JSON object to
// stdout and exits.
//
//   node svg-bridge.mjs self-check
//       Loads both packages and prints the converter id.
//   node svg-bridge.mjs convert <icon|horizontal-border|repeating-pattern|loader>
//       stdin: the original SVG bytes. stdout: the importer's result.
//   node svg-bridge.mjs check-asset
//       stdin: {"asset": {...}}. Validates the asset definition with the
//       library and renders it, as the website would.
//
// Both packages must be built first (see apps/api/README.md):
//   pnpm --filter kbach-khmer --filter kbach-khmer-svg-import build

const MAX_INPUT_BYTES = 4 * 1024 * 1024;
const packages = new URL("../../../packages/", import.meta.url);

function emit(value, exitCode = 0) {
  process.stdout.write(JSON.stringify(value));
  process.exitCode = exitCode;
}

async function readStdin() {
  const chunks = [];
  let total = 0;
  for await (const chunk of process.stdin) {
    total += chunk.length;
    if (total > MAX_INPUT_BYTES) throw new Error("input too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function loadPackages() {
  try {
    const importer = await import(new URL("svg-import/dist/index.js", packages).href);
    const library = await import(new URL("kbach-khmer/dist/index.js", packages).href);
    return { importer, library };
  } catch (error) {
    emit(
      {
        ok: false,
        error: "MODULES_UNAVAILABLE",
        message:
          "The SVG importer or the library is not built. Run: pnpm install && pnpm --filter kbach-khmer --filter kbach-khmer-svg-import build",
        detail: String(error?.message ?? error).slice(0, 500),
      },
      3,
    );
    return null;
  }
}

function checkAsset(library, asset) {
  if (asset?.kind === "icon") {
    library.validateIconAsset(asset);
    const icon = library.renderIcon(asset);
    return { kind: "icon", svgLength: icon.svg.length };
  }
  if (asset?.kind === "horizontal-border") {
    library.validateBorderAsset(asset);
    library.renderBorder(asset);
    // One repeat is enough to prove it exports, and stays below the library's
    // file size limit for every drawing the importer can produce.
    const file = library.exportBorderSvg(asset, { width: Math.ceil(asset.motifSize.default) });
    return { kind: "horizontal-border", svgLength: file.svg.length, tileCount: file.tileCount };
  }
  if (asset?.kind === "repeating-pattern") {
    library.validatePatternAsset(asset);
    const side = Math.ceil(asset.motifSize.default);
    const file = library.exportPatternSvg(asset, { width: side, height: side });
    return { kind: "repeating-pattern", svgLength: file.svg.length };
  }
  if (asset?.kind === "loader") {
    library.validateLoaderAsset(asset);
    return { kind: "loader", svgLength: library.renderLoader(asset).svg.length };
  }
  throw new library.KbachKhmerError("INVALID_ASSET", "asset.kind", "is not supported");
}

async function main() {
  const [mode, kind] = process.argv.slice(2);
  const modules = await loadPackages();
  if (!modules) return;
  const { importer, library } = modules;

  if (mode === "self-check") {
    emit({ ok: true, converter: importer.CONVERTER_ID, maxBytes: importer.IMPORT_LIMITS.maxBytes });
    return;
  }

  if (mode === "convert") {
    if (!["icon", "horizontal-border", "repeating-pattern", "loader"].includes(kind)) {
      emit({ ok: false, error: "BAD_ARGUMENTS", message: "unknown kind" }, 2);
      return;
    }
    const bytes = new Uint8Array(await readStdin());
    const result = importer.importSvg(bytes, { kind });
    emit({ converter: importer.CONVERTER_ID, ...result });
    return;
  }

  if (mode === "check-asset") {
    const input = JSON.parse((await readStdin()).toString("utf8"));
    try {
      emit({ ok: true, ...checkAsset(library, input.asset) });
    } catch (error) {
      if (error instanceof library.KbachKhmerError) {
        emit({ ok: false, error: error.code, path: error.path, message: error.message });
        return;
      }
      throw error;
    }
    return;
  }

  emit({ ok: false, error: "BAD_ARGUMENTS", message: "unknown mode" }, 2);
}

main().catch((error) => {
  emit(
    { ok: false, error: "BRIDGE_FAILED", message: String(error?.message ?? error).slice(0, 500) },
    1,
  );
});
