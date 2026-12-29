/**
 * Checks how the code uses the message files. The type checker knows every key,
 * but not the values a message needs, and it cannot see that nothing uses a
 * message any more. Both would only show on the page.
 */
import { fileURLToPath } from "node:url";
import { TYPE, parse, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { loadMessages, type MessageTree } from "./messages";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SRC = fileURLToPath(new URL("../", import.meta.url));

/** Messages reached by a value the code does not spell out. Each needs a reason. */
const USED_BY_VALUE: readonly (readonly [prefix: string, reason: string])[] = [
  ["svgImport.", "`ImportFinding` builds the key from the importer's code."],
];

/** The values and tags one message needs. */
function inputs(elements: readonly MessageFormatElement[]): string[] {
  return elements.flatMap((element) => {
    switch (element.type) {
      case TYPE.literal:
      case TYPE.pound:
        return [];
      case TYPE.tag:
        return [element.value, ...inputs(element.children)];
      case TYPE.select:
      case TYPE.plural:
        return [
          element.value,
          ...Object.values(element.options).flatMap((option) => inputs(option.value)),
        ];
      default:
        return [element.value];
    }
  });
}

function flatten(tree: MessageTree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]): [string, string][] =>
    typeof value === "string" ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`),
  );
}

interface Call {
  readonly at: string;
  /** Every full key this call can use. */
  readonly keys: readonly string[];
  /** The names given, or `null` when they are not written out in the call. */
  readonly values: readonly string[] | null;
}

/** The type checker knows which keys a variable or a template can be. */
function program(): ts.Program {
  const { config } = ts.readConfigFile(`${ROOT}tsconfig.json`, ts.sys.readFile);
  const { options, fileNames } = ts.parseJsonConfigFileContent(config, ts.sys, ROOT);
  return ts.createProgram(
    fileNames.filter((name) => !/\.test\.tsx?$/.test(name)),
    { ...options, noEmit: true, incremental: false },
  );
}

/** Every text a value can be, or `null` when it can be any text. */
function textsOf(type: ts.Type): string[] | null {
  if (type.isStringLiteral()) return [type.value];
  if (!type.isUnion()) return null;
  const all = type.types.map(textsOf);
  return all.includes(null) ? null : all.flatMap((texts) => texts ?? []);
}

function namesIn(node: ts.Expression | undefined): readonly string[] | null {
  if (node === undefined) return [];
  if (!ts.isObjectLiteralExpression(node)) return null;
  const names: string[] = [];
  for (const property of node.properties) {
    if (ts.isSpreadAssignment(property)) return null;
    names.push(property.name.getText().replace(/^["']|["']$/g, ""));
  }
  return names;
}

/** The namespace of `useTranslations("x")`, `await getTranslations("x")` and tests' translators. */
function namespaceOf(node: ts.Expression | undefined): string | null {
  if (node === undefined) return null;
  if (ts.isAwaitExpression(node)) return namespaceOf(node.expression);
  if (!ts.isCallExpression(node)) return null;
  if (!/^(use|get)Translations$/.test(node.expression.getText())) return null;
  const [name] = node.arguments;
  return name === undefined ? "" : ts.isStringLiteralLike(name) ? name.text : null;
}

function callsIn(path: string, file: ts.SourceFile, checker: ts.TypeChecker): Call[] {
  const calls: Call[] = [];
  // type Text = ReturnType<typeof useTranslations<"catalog.use">>; passed as an argument.
  const passed = new Map(
    [...file.text.matchAll(/^type (\w+) = .*Translations<"([^"]+)">/gm)].map((match) => [
      match[1] ?? "",
      match[2] ?? "",
    ]),
  );

  function visit(node: ts.Node, outer: ReadonlyMap<string, string>): void {
    let scope = outer;
    if (ts.isBlock(node) || ts.isSourceFile(node)) {
      const inner = new Map(outer);
      for (const statement of node.statements) {
        if (!ts.isVariableStatement(statement)) continue;
        for (const { name, initializer } of statement.declarationList.declarations) {
          if (ts.isIdentifier(name)) {
            const namespace = namespaceOf(initializer);
            if (namespace !== null) inner.set(name.text, namespace);
          } else if (
            // const [a, b] = await Promise.all([getTranslations("a"), getTranslations("b")]);
            ts.isArrayBindingPattern(name) &&
            initializer &&
            ts.isAwaitExpression(initializer) &&
            ts.isCallExpression(initializer.expression)
          ) {
            const [list] = initializer.expression.arguments;
            if (!list || !ts.isArrayLiteralExpression(list)) continue;
            name.elements.forEach((element, index) => {
              const namespace = namespaceOf(list.elements[index]);
              if (ts.isBindingElement(element) && namespace !== null) {
                inner.set(element.name.getText(), namespace);
              }
            });
          }
        }
      }
      scope = inner;
    }
    if (ts.isFunctionLike(node)) {
      const inner = new Map(scope);
      for (const { name, type } of node.parameters) {
        const namespace = type && passed.get(type.getText());
        if (namespace) inner.set(name.getText(), namespace);
      }
      scope = inner;
    }
    if (ts.isCallExpression(node)) {
      const method = ts.isPropertyAccessExpression(node.expression) ? node.expression : null;
      const direct = namespaceOf(method?.expression ?? node.expression);
      const target = (method?.expression ?? node.expression).getText();
      const namespace = direct ?? scope.get(target);
      const [key, values] = node.arguments;
      const translates = method === null || ["rich", "markup", "raw"].includes(method.name.text);
      if (key && translates && namespace !== undefined) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
        const texts = textsOf(checker.getTypeAtLocation(key));
        const at = `${path}:${line + 1}`;
        if (texts === null) throw new Error(`${at}: the key can be any text`);
        calls.push({
          at,
          keys: texts.map((text) => (namespace === "" ? text : `${namespace}.${text}`)),
          values: namesIn(values),
        });
      }
    }
    ts.forEachChild(node, (child) => visit(child, scope));
  }

  visit(file, new Map());
  return calls;
}

function allCalls(): Call[] {
  const built = program();
  const checker = built.getTypeChecker();
  return built
    .getSourceFiles()
    .filter(({ fileName }) => fileName.startsWith(SRC))
    .flatMap((file) => callsIn(file.fileName.slice(SRC.length), file, checker));
}

describe("the use of messages", () => {
  const calls = allCalls();

  it("gives every message the values it needs", async () => {
    const messages = new Map(flatten(await loadMessages("en")));
    expect(calls.length).toBeGreaterThan(500);
    const problems = calls.flatMap(({ at, keys, values }) =>
      values === null
        ? []
        : keys.flatMap((key) =>
            inputs(parse(messages.get(key) ?? ""))
              .filter((input) => !values.includes(input))
              .map((input) => `${at}: ${key} needs {${input}}`),
          ),
    );
    expect(problems).toEqual([]);
  });

  it("leaves no message without a user", async () => {
    const used = new Set(calls.flatMap(({ keys }) => keys));
    const unused = flatten(await loadMessages("en"))
      .map(([name]) => name)
      .filter((name) => !used.has(name))
      .filter((name) => !USED_BY_VALUE.some(([prefix]) => name.startsWith(prefix)));
    expect(unused).toEqual([]);
  });
});
