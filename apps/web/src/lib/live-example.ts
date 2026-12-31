/**
 * Runs the one library call in an editable docs example. The text is parsed,
 * never evaluated as JavaScript: a call to a known function with a sample and
 * an object of plain values, which is all these examples need.
 */
import {
  exportBorderSvg,
  exportPatternSvg,
  renderBorder,
  renderIcon,
  renderLoader,
  renderPattern,
  type LoaderAsset,
  type RepeatingPatternAsset,
} from "kbach-khmer";
import type { Messages } from "../i18n/messages";
import type { BorderEntry, Exported, IconEntry } from "./catalog";

/** The parts of a package export that an example needs. */
type Sample<Entry extends BorderEntry | IconEntry> = Pick<
  Exported<Entry>,
  "kind" | "nameEn" | "importPath" | "exportName" | "asset"
>;

export interface LoaderSample {
  readonly kind: "loader";
  readonly nameEn: string;
  readonly importPath: string;
  readonly exportName: string;
  readonly asset: LoaderAsset;
}

export interface PatternSample {
  readonly kind: "pattern";
  readonly nameEn: string;
  readonly importPath: string;
  readonly exportName: string;
  readonly asset: RepeatingPatternAsset;
}

/** A piece an example can draw. A page sends its own few, not the whole package. */
export type LiveSample = Sample<BorderEntry> | Sample<IconEntry> | LoaderSample | PatternSample;

export type OptionValue = string | number | boolean;

export interface LiveCall {
  readonly name: string;
  readonly asset: string;
  readonly options: Readonly<Record<string, OptionValue>>;
}

export type LiveResult =
  | { readonly kind: "border"; readonly entry: Sample<BorderEntry>; readonly style: BorderStyle }
  | { readonly kind: "pattern"; readonly entry: PatternSample; readonly style: PatternStyle }
  | {
      readonly kind: "file";
      readonly entry: Sample<BorderEntry> | PatternSample;
      readonly svg: string;
      readonly fileName: string;
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly kind: "icon";
      readonly entry: Sample<IconEntry>;
      readonly dataUrl: string;
      readonly size: number;
    }
  | {
      readonly kind: "loader";
      readonly entry: LoaderSample;
      readonly dataUrl: string;
      readonly width: number;
      readonly height: number;
    };

type BorderStyle = Pick<
  ReturnType<typeof renderBorder>,
  "backgroundImage" | "backgroundRepeat" | "backgroundSize" | "backgroundPosition" | "height"
>;

type PatternStyle = Pick<
  ReturnType<typeof renderPattern>,
  "backgroundImage" | "backgroundRepeat" | "backgroundSize" | "backgroundPosition"
>;

type ProblemKey = keyof Messages["docsNav"]["live"]["error"];

/** A mistake in the example's own text, before the library sees it: `docsNav.live.error.<key>`. */
export class ExampleError extends Error {
  constructor(
    readonly key: ProblemKey,
    readonly values: Readonly<Record<string, string>> = {},
  ) {
    super(key);
    this.name = "ExampleError";
  }
}

/** Spaces and comments, so a line can be commented out. */
const SKIP = /(?:\s|\/\/.*|\/\*[^]*?\*\/)*/y;
/** The last kind is a color without its quotes: no value, but one word in the message. */
const TOKEN =
  /[A-Za-z_$][\w$]*|-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|"[^"\\\n]*"|'[^'\\\n]*'|`[^`\\$]*`|[(){}:,;]|#\w+/y;

function tokens(source: string): string[] {
  const found: string[] = [];
  let at = 0;
  for (;;) {
    SKIP.lastIndex = at;
    at += SKIP.exec(source)?.[0].length ?? 0;
    if (at === source.length) return found;
    TOKEN.lastIndex = at;
    const token = TOKEN.exec(source)?.[0];
    if (!token) {
      // Text built from other values would need them evaluated.
      if (/^`[^`]*\$\{/.test(source.slice(at)))
        throw new ExampleError("unexpected", { found: "${" });
      if (/["'`]/.test(source.charAt(at))) throw new ExampleError("quote");
      throw new ExampleError("unexpected", { found: source.charAt(at) });
    }
    found.push(token);
    at += token.length;
  }
}

export function parseCall(source: string): LiveCall {
  const list = tokens(source);
  let at = 0;
  const next = () => list[at++];
  const expect = (wanted: string) => {
    const found = next();
    if (found !== wanted) {
      if (found === undefined) throw new ExampleError("addAtEnd", { wanted });
      throw new ExampleError("expectedBefore", { wanted, found });
    }
  };
  const word = (kind: "function" | "ornament" | "option") => {
    const found = next();
    if (found === undefined) throw new ExampleError(kind);
    if (!/^[A-Za-z_$]/.test(found)) throw new ExampleError(`${kind}Instead`, { found });
    return found;
  };

  const name = word("function");
  expect("(");
  const asset = word("ornament");
  const options: Record<string, OptionValue> = {};
  if (list[at] === ",") {
    at += 1;
    if (list[at] !== ")") {
      expect("{");
      while (list[at] !== "}") {
        const key = word("option");
        expect(":");
        const value = next();
        if (value === undefined) throw new ExampleError("noValue", { option: key });
        if (/^["'`]/.test(value)) options[key] = value.slice(1, -1);
        else if (value === "true" || value === "false") options[key] = value === "true";
        else if (/^[-.\d]/.test(value)) options[key] = Number(value);
        else throw new ExampleError("badValue", { option: key, found: value });
        if (list[at] !== "}") expect(",");
      }
      expect("}");
      if (list[at] === ",") at += 1;
    }
  }
  expect(")");
  if (list[at] === ";") at += 1;
  if (at < list.length) throw new ExampleError("oneCall");
  return { name, asset, options };
}

const FUNCTIONS = [
  "renderBorder",
  "exportBorderSvg",
  "renderPattern",
  "exportPatternSvg",
  "renderIcon",
  "renderLoader",
];

/** Calls the library as written, so its own checks and messages apply. */
export function runCall(
  { name, asset, options }: LiveCall,
  samples: readonly LiveSample[],
): LiveResult {
  const entry = samples.find(({ exportName }) => exportName === asset);
  if (!entry) {
    throw new ExampleError("noOrnament", {
      name: asset,
      names: samples.map(({ exportName }) => exportName).join(", "),
    });
  }
  if (name === "renderLoader" && entry.kind === "loader") {
    const { dataUrl, width, height } = renderLoader(entry.asset, options);
    return { kind: "loader", entry, dataUrl, width, height };
  }
  if (name === "renderIcon" && entry.kind === "icon") {
    const { dataUrl, size } = renderIcon(entry.asset, options);
    return { kind: "icon", entry, dataUrl, size };
  }
  if (name === "renderPattern" && entry.kind === "pattern") {
    return { kind: "pattern", entry, style: renderPattern(entry.asset, options) };
  }
  if (name === "exportPatternSvg" && entry.kind === "pattern") {
    // The library reports a missing width or height itself.
    const area = options as unknown as { width: number; height: number };
    return { kind: "file", entry, ...exportPatternSvg(entry.asset, area) };
  }
  if (!FUNCTIONS.includes(name)) throw new ExampleError("notFunction", { name });
  // A known function with the wrong kind of piece: say which function draws it.
  if (entry.kind === "icon") throw new ExampleError("isIcon", { name: asset });
  if (entry.kind === "loader") throw new ExampleError("isLoader", { name: asset });
  if (entry.kind === "pattern") throw new ExampleError("isPattern", { name: asset });
  if (name !== "renderBorder" && name !== "exportBorderSvg") {
    throw new ExampleError("isBorder", { name: asset });
  }
  if (name === "renderBorder") {
    return { kind: "border", entry, style: renderBorder(entry.asset, options) };
  }
  // The library reports a missing width itself.
  const file = exportBorderSvg(entry.asset, options as unknown as { width: number });
  return { kind: "file", entry, ...file };
}

/** The import lines a call needs. */
export function importsFor({ name, asset }: LiveCall, samples: readonly LiveSample[]): string {
  const entry = samples.find(({ exportName }) => exportName === asset);
  return [
    `import { ${name} } from "kbach-khmer";`,
    ...(entry ? [`import { ${asset} } from "${entry.importPath}";`] : []),
  ].join("\n");
}
