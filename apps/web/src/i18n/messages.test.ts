/**
 * Checks the message files in `messages/`: every text can be read, Khmer fits
 * the English it translates, every value the API can send has a text, and a
 * reviewed file has not changed since its review.
 *
 * `messages/review-status.json` records the review of each Khmer file:
 *   { "status": "draft" }
 *   { "status": "reviewed", "reviewer": "…", "date": "2027-01-31", "hash": "…" }
 * The hash covers the English and Khmer text that the reviewer read. Give a
 * reviewed file a wrong hash, and the failing test prints the right one.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import {
  isPluralElement,
  isPoundElement,
  isLiteralElement,
  isSelectElement,
  isTagElement,
  parse,
  type MessageFormatElement,
} from "@formatjs/icu-messageformat-parser";
import { createTranslator } from "next-intl";
import type { ImportIssueCode, ImportNoteCode } from "kbach-khmer-svg-import";
import { describe, expect, it } from "vitest";
import type { ApiErrorCode, FieldErrorCode } from "../lib/api/client";
import { CLAIM_KINDS } from "../lib/claims";
import { STUDIO_ROLES } from "../lib/api/client";
import { CLAIM_VERDICTS, REVISION_STATUSES } from "../lib/workflow/model";
import type { AssetKind, HistoryEventKind } from "../lib/workflow/model";
import { loadMessages, withFallback, type MessageTree } from "./messages";
import khmerFiles from "./messages.km";

const FOLDER = new URL("../../messages/", import.meta.url);

const read = (path: string) => JSON.parse(readFileSync(new URL(path, FOLDER), "utf8"));
const namespaces = (locale: string) =>
  readdirSync(new URL(`${locale}/`, FOLDER))
    .map((file) => file.replace(/\.json$/, ""))
    .sort();

interface Review {
  readonly status: "draft" | "reviewed";
  readonly reviewer?: string;
  readonly date?: string;
  readonly hash?: string;
}

/** Every text with its full key: `nav.catalog` -> "Catalog". */
function flatten(tree: MessageTree, prefix = ""): Map<string, string> {
  return new Map(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === "string"
        ? [[`${prefix}${key}`, value] as const]
        : [...flatten(value, `${prefix}${key}.`)],
    ),
  );
}

/** What the code must supply to a message: `{count}`, `<link>`, `{kind=icon}`. */
function inputs(elements: readonly MessageFormatElement[]): string[] {
  return elements.flatMap((element) => {
    if (isLiteralElement(element) || isPoundElement(element)) return [];
    if (isTagElement(element)) return [`<${element.value}>`, ...inputs(element.children)];
    const nested =
      isPluralElement(element) || isSelectElement(element)
        ? Object.values(element.options).flatMap(({ value }) => inputs(value))
        : [];
    // Plural forms differ between languages. Select options are the code's own values.
    const options = isSelectElement(element)
      ? Object.keys(element.options).map((option) => `{${element.value}=${option}}`)
      : [];
    return [`{${element.value}}`, ...options, ...nested];
  });
}

const signature = (message: string) => [...new Set(inputs(parse(message)))].sort().join(" ");

const hashOf = (english: MessageTree, khmer: MessageTree) =>
  createHash("sha256")
    .update(JSON.stringify([english, khmer]))
    .digest("hex")
    .slice(0, 16);

/** Everything wrong with one pair of files. */
function problems(english: MessageTree, khmer: MessageTree, review: Review): string[] {
  const [en, km] = [flatten(english), flatten(khmer)];
  const found: string[] = [];
  const read = (language: string, key: string, message: string) => {
    if (message.trim() === "") found.push(`${language} ${key}: is empty`);
    try {
      return signature(message);
    } catch (error) {
      found.push(`${language} ${key}: cannot be read (${(error as Error).message})`);
      return null;
    }
  };
  for (const [key, message] of en) read("English", key, message);
  for (const [key, message] of km) {
    const source = en.get(key);
    const actual = read("Khmer", key, message);
    if (source === undefined) {
      found.push(`Khmer ${key}: English has no such key`);
      continue;
    }
    let expected: string;
    try {
      expected = signature(source);
    } catch {
      continue; // Reported above.
    }
    if (actual !== null && actual !== expected) {
      found.push(`Khmer ${key}: uses "${actual}", but English uses "${expected}"`);
    }
  }
  if (review.status === "reviewed") {
    if (!review.reviewer?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(review.date ?? "")) {
      found.push("The review needs a reviewer and a date");
    }
    for (const key of en.keys()) if (!km.has(key)) found.push(`Khmer ${key}: is missing`);
    const hash = hashOf(english, khmer);
    if (review.hash !== hash) {
      found.push(
        `The text changed after its review. Review it again, then set the hash to ${hash}`,
      );
    }
  } else if (review.status !== "draft") {
    found.push('The review status must be "draft" or "reviewed"');
  }
  return found;
}

describe("checking a pair of message files", () => {
  const draft: Review = { status: "draft" };

  it("accepts gaps and other plural forms in a draft", () => {
    const english = {
      results: "{count, plural, one {# result} other {# results}}",
      page: "Page {page}. <link>Go back</link>",
    };
    expect(problems(english, { results: "{count, plural, other {លទ្ធផល #}}" }, draft)).toEqual([]);
    expect(problems(english, { results: "លទ្ធផល {count}" }, draft)).toEqual([]);
  });

  it.each([
    ["a renamed argument", { a: "{count} files" }, { a: "ឯកសារ {total}" }, /uses "{total}"/],
    ["a missing tag", { a: "<link>Go</link>" }, { a: "ទៅ" }, /English uses "<link>"/],
    [
      "a missing choice",
      { a: "{kind, select, icon {Icon} other {Border}}" },
      { a: "{kind, select, other {ស៊ុម}}" },
      /{kind=icon}/,
    ],
    ["a key English lacks", { a: "A" }, { b: "ខ" }, /b: English has no such key/],
    ["a text that cannot be read", { a: "{count" }, {}, /English a: cannot be read/],
    ["an empty text", { a: "A" }, { a: " " }, /Khmer a: is empty/],
    ["a group in place of a text", { a: "A" }, { a: { b: "ខ" } }, /a.b: English has no such key/],
  ])("reports %s", (_, english, khmer, message) => {
    expect(problems(english as MessageTree, khmer as MessageTree, draft).join("\n")).toMatch(
      message,
    );
  });

  it("holds a reviewed file to its review", () => {
    const [english, khmer] = [{ a: "A" }, { a: "ក" }];
    const review: Review = {
      status: "reviewed",
      reviewer: "Test reviewer",
      date: "2027-01-31",
      hash: hashOf(english, khmer),
    };
    expect(problems(english, khmer, review)).toEqual([]);
    expect(problems({ a: "B" }, khmer, review).join()).toMatch(/changed after its review/);
    expect(problems(english, {}, review).join()).toMatch(/a: is missing/);
    expect(problems(english, khmer, { ...review, reviewer: "" }).join()).toMatch(
      /needs a reviewer/,
    );
  });
});

describe("the message files", () => {
  const reviews = read("review-status.json") as Record<string, Review>;

  it("exist in both languages, are loaded and have a review status", async () => {
    const files = namespaces("en");
    expect(namespaces("km")).toEqual(files);
    expect(Object.keys(await loadMessages("en")).sort()).toEqual(files);
    expect(Object.keys(khmerFiles).sort()).toEqual(files);
    expect(Object.keys(reviews).sort()).toEqual(files);
  });

  it.each(namespaces("en"))("%s has no problems", (name) => {
    const [english, khmer] = [read(`en/${name}.json`), read(`km/${name}.json`)];
    const total = flatten(english).size;
    const done = flatten(khmer).size;
    console.info(
      `Khmer ${name}: ${done} of ${total} texts (${Math.round((done / total) * 100)}%), ${reviews[name]?.status}`,
    );
    expect(problems(english, khmer, reviews[name] ?? { status: "draft" })).toEqual([]);
  });

  it("have the text of every value the API can send", async () => {
    const { errors, svgImport, workflow } = await loadMessages("en");
    const sorted = (values: readonly string[]) => [...values].sort();
    expect(sorted(Object.keys(workflow.status))).toEqual(sorted(REVISION_STATUSES));
    expect(sorted(Object.keys(workflow.role))).toEqual(sorted(STUDIO_ROLES));
    expect(sorted(Object.keys(workflow.claimVerdict))).toEqual(sorted(CLAIM_VERDICTS));
    expect(sorted(Object.keys(workflow.claimKind))).toEqual(sorted(CLAIM_KINDS));
    // Type checking fails here when a value has no text.
    const codes: Record<ApiErrorCode, string> = errors.api;
    const fields: Record<FieldErrorCode, string> = errors.field;
    const problems: Record<ImportIssueCode, { message: string; fix: string }> = svgImport;
    const notes: Record<ImportNoteCode, { message: string }> = svgImport;
    const events: Record<HistoryEventKind, string> = workflow.event;
    const kinds: Record<AssetKind, string> = workflow.kind;
    expect(Object.keys(codes)).toContain("UNAVAILABLE");
    expect([
      fields.REQUIRED,
      events.published,
      kinds.icon,
      problems.EMPTY.fix,
      notes.DEFAULT_FILL.message,
    ]).not.toContain(undefined);
  });
});

describe("counting", () => {
  it.each([
    [0, "0 results"],
    [1, "1 result"],
    [2, "2 results"],
  ])("%i in English", async (count, text) => {
    const t = createTranslator({ locale: "en", messages: await loadMessages("en") });
    expect(t("catalog.results", { count })).toBe(text);
    expect(t("shell.pagination.count.results", { total: count })).toBe(text);
  });
});

describe("loading messages", () => {
  it("fills missing Khmer text from English, at every level", () => {
    const english = { a: "A", group: { b: "B", c: "C" } };
    expect(withFallback(english, { group: { c: "គ" } })).toEqual({
      a: "A",
      group: { b: "B", c: "គ" },
    });
    expect(english.group.c).toBe("C");
  });

  it("works with next-intl", async () => {
    const t = createTranslator({ locale: "km", messages: await loadMessages("km") });
    expect(t("shell.nav.docs")).toBe("ឯកសារ");
    expect(t("catalog.results", { count: 0 })).toBe("លទ្ធផល 0");
    expect(t("workflow.status.changes-requested")).toBe("បានស្នើឱ្យកែប្រែ");
  });
});
