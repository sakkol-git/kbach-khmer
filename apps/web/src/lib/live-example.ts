/**
 * Runs the one library call in an editable docs example. The text is parsed,
 * never evaluated as JavaScript: a call to a known function with a sample and
 * an object of plain values, which is all these examples need.
 */
import { exportBorderSvg, renderBorder, renderIcon } from "kbach-khmer";
import { CATALOG, type BorderEntry, type Exported, type IconEntry } from "./catalog";

export type OptionValue = string | number | boolean;

export interface LiveCall {
  readonly name: string;
  readonly asset: string;
  readonly options: Readonly<Record<string, OptionValue>>;
}

export type LiveResult =
  | { readonly kind: "border"; readonly entry: Exported<BorderEntry>; readonly style: BorderStyle }
  | {
      readonly kind: "file";
      readonly entry: Exported<BorderEntry>;
      readonly svg: string;
      readonly fileName: string;
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly kind: "icon";
      readonly entry: Exported<IconEntry>;
      readonly dataUrl: string;
      readonly size: number;
    };

type BorderStyle = Pick<
  ReturnType<typeof renderBorder>,
  "backgroundImage" | "backgroundRepeat" | "backgroundSize" | "backgroundPosition" | "height"
>;

/** A mistake in the example's own text, before the library sees it. */
export class ExampleError extends Error {}

const TOKEN =
  /\s*(?:([A-Za-z_$][\w$]*)|(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)|("[^"\\\n]*"|'[^'\\\n]*')|([(){}:,;]))/y;

function tokens(source: string): string[] {
  const found: string[] = [];
  const text = source.trim();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const start = TOKEN.lastIndex;
    const match = TOKEN.exec(text);
    if (!match) {
      const rest = text.slice(start).trim();
      throw new ExampleError(
        /^["']/.test(rest)
          ? "A text value is missing its closing quote."
          : `Unexpected “${rest[0]}”.`,
      );
    }
    found.push(match[0].trim());
  }
  return found;
}

export function parseCall(source: string): LiveCall {
  const list = tokens(source);
  let at = 0;
  const next = () => list[at++];
  const expect = (wanted: string) => {
    const found = next();
    if (found !== wanted) {
      throw new ExampleError(
        found === undefined
          ? `Add a “${wanted}” at the end.`
          : `Expected “${wanted}” before “${found}”.`,
      );
    }
  };
  const word = (what: string) => {
    const found = next();
    if (found === undefined || !/^[A-Za-z_$]/.test(found)) {
      throw new ExampleError(
        `Expected ${what}${found === undefined ? "" : ` instead of “${found}”`}.`,
      );
    }
    return found;
  };

  const name = word("a function name");
  expect("(");
  const asset = word("the name of a sample");
  const options: Record<string, OptionValue> = {};
  if (list[at] === ",") {
    at += 1;
    if (list[at] !== ")") {
      expect("{");
      while (list[at] !== "}") {
        const key = word("an option name");
        expect(":");
        const value = next();
        if (value === undefined) throw new ExampleError(`Give “${key}” a value.`);
        if (/^["']/.test(value)) options[key] = value.slice(1, -1);
        else if (value === "true" || value === "false") options[key] = value === "true";
        else if (/^[-.\d]/.test(value)) options[key] = Number(value);
        else throw new ExampleError(`“${key}” needs a number or a text in quotes, not “${value}”.`);
        if (list[at] !== "}") expect(",");
      }
      expect("}");
      if (list[at] === ",") at += 1;
    }
  }
  expect(")");
  if (list[at] === ";") at += 1;
  if (at < list.length) throw new ExampleError("This example runs one call only.");
  return { name, asset, options };
}

/** Calls the library as written, so its own checks and messages apply. */
export function runCall({ name, asset, options }: LiveCall): LiveResult {
  const entry = CATALOG.find(({ exportName }) => exportName === asset);
  if (!entry) {
    throw new ExampleError(
      `There is no sample called “${asset}”. Try ${CATALOG.slice(0, 3)
        .map(({ exportName }) => exportName)
        .join(", ")}.`,
    );
  }
  if (name === "renderIcon") {
    if (entry.kind !== "icon") throw new ExampleError(`“${asset}” is a border. Use renderBorder.`);
    const { dataUrl, size } = renderIcon(entry.asset, options);
    return { kind: "icon", entry, dataUrl, size };
  }
  if (name !== "renderBorder" && name !== "exportBorderSvg") {
    throw new ExampleError(`“${name}” is not one of the functions this example can run.`);
  }
  if (entry.kind !== "border") throw new ExampleError(`“${asset}” is an icon. Use renderIcon.`);
  if (name === "renderBorder") {
    return { kind: "border", entry, style: renderBorder(entry.asset, options) };
  }
  // The library reports a missing width itself.
  const file = exportBorderSvg(entry.asset, options as unknown as { width: number });
  return { kind: "file", entry, ...file };
}

/** The import lines a call needs. */
export function importsFor({ name, asset }: LiveCall): string {
  const entry = CATALOG.find(({ exportName }) => exportName === asset);
  return [
    `import { ${name} } from "kbach-khmer";`,
    ...(entry ? [`import { ${asset} } from "${entry.importPath}";`] : []),
  ].join("\n");
}
