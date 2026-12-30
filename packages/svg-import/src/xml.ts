/**
 * Strict XML parsing into a small, inert tree. Uses saxes, a conforming
 * non-validating XML parser with namespace support. It never loads external
 * files and only expands the five predefined entities and character
 * references; anything else is a well-formedness error.
 */
import { SaxesParser, type SaxesAttributeNS, type SaxesTagNS } from "saxes";
import type { ImportIssue } from "./issues.js";

export interface XmlAttribute {
  /** Qualified name as written, e.g. `xlink:href`. */
  readonly name: string;
  readonly prefix: string;
  readonly local: string;
  readonly uri: string;
  readonly value: string;
}

export interface XmlElement {
  readonly type: "element";
  readonly name: string;
  readonly local: string;
  readonly uri: string;
  readonly attributes: readonly XmlAttribute[];
  readonly children: XmlNode[];
  readonly line: number;
  /** Where its start tag ends in the text, just after the `>`. */
  readonly tagEnd: number;
}

export interface XmlText {
  readonly type: "text";
  readonly text: string;
  readonly line: number;
}

export type XmlNode = XmlElement | XmlText;

export const IMPORT_LIMITS = Object.freeze({
  /** Largest accepted file, checked before parsing. */
  maxBytes: 256 * 1024,
  /** Largest number of elements in the file. */
  maxElements: 4000,
  /** Deepest element nesting. */
  maxDepth: 32,
});

export type ParseResult =
  | { readonly ok: true; readonly root: XmlElement }
  | { readonly ok: false; readonly issue: ImportIssue };

/** Parse XML text. Only the first problem is reported: later ones depend on it. */
export function parseXml(text: string): ParseResult {
  const parser = new SaxesParser({ xmlns: true, position: true });
  const stack: XmlElement[] = [];
  let root: XmlElement | undefined;
  let count = 0;
  let stopped: ImportIssue | undefined;

  const stop = (issue: ImportIssue): never => {
    stopped = issue;
    throw new Error(issue.message);
  };

  parser.on("doctype", () =>
    stop({
      code: "DOCTYPE",
      message: "The file has a document type declaration (<!DOCTYPE …>).",
      fix: "Export without a DOCTYPE (Illustrator: SVG 1.1 profile is fine; uncheck any “DTD” option), or delete the <!DOCTYPE …> line.",
      line: parser.line,
    }),
  );
  parser.on("processinginstruction", (pi) =>
    stop({
      code: "PROCESSING_INSTRUCTION",
      message: `The file has a processing instruction <?${pi.target} …?>, which can load style sheets or other files.`,
      fix: "Delete that line. Only the <?xml …?> declaration at the very top is allowed.",
      line: parser.line,
    }),
  );
  parser.on("opentag", (tag: SaxesTagNS) => {
    count += 1;
    if (count > IMPORT_LIMITS.maxElements) {
      stop({
        code: "TOO_COMPLEX",
        message: `The file has more than ${IMPORT_LIMITS.maxElements} elements.`,
        fix: "Simplify the drawing or remove unused layers before exporting.",
      });
    }
    if (stack.length >= IMPORT_LIMITS.maxDepth) {
      stop({
        code: "TOO_COMPLEX",
        message: `Elements are nested more than ${IMPORT_LIMITS.maxDepth} levels deep.`,
        fix: "Ungroup nested groups before exporting.",
        line: parser.line,
      });
    }
    const attributes = Object.values(tag.attributes).map((a: SaxesAttributeNS) => ({
      name: a.name,
      prefix: a.prefix,
      local: a.local,
      uri: a.uri,
      value: a.value,
    }));
    const element: XmlElement = {
      type: "element",
      name: tag.name,
      local: tag.local,
      uri: tag.uri,
      attributes,
      children: [],
      line: parser.line,
      tagEnd: parser.position,
    };
    const parent = stack.at(-1);
    if (parent) parent.children.push(element);
    else root = element;
    stack.push(element);
  });
  parser.on("closetag", () => {
    stack.pop();
  });
  const onText = (text: string) => {
    stack.at(-1)?.children.push({ type: "text", text, line: parser.line });
  };
  parser.on("text", onText);
  parser.on("cdata", onText);

  try {
    parser.write(text).close();
  } catch (error) {
    if (stopped) return { ok: false, issue: stopped };
    const detail = error instanceof Error ? error.message.replace(/^[^:]*:\d+:\d+: /, "") : "";
    return {
      ok: false,
      issue: {
        code: "MALFORMED_XML",
        message: `The file is not well-formed XML${detail ? `: ${detail}` : "."}`,
        fix: "Export the SVG again from your drawing program; hand-edited files often have an unclosed tag, a stray “&” or a missing quote.",
        line: parser.line,
      },
    };
  }
  if (!root) {
    return {
      ok: false,
      issue: {
        code: "MALFORMED_XML",
        message: "The file has no root element.",
        fix: "Choose an SVG file exported from a drawing program.",
      },
    };
  }
  return { ok: true, root };
}
