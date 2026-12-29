/**
 * Shared Tailwind class recipes for repeated UI pieces. Class names are kept
 * as complete strings so Tailwind can find them. Colors, sizes and radii all
 * come from the design tokens through the theme in globals.css.
 */

type ClassPart = string | false | null | undefined;

/** Join class names, skipping empty values. */
export function cx(...parts: ClassPart[]): string {
  return parts.filter(Boolean).join(" ");
}

// Variants and sizes below never set the same CSS property as the base or as
// each other: Tailwind does not let a later class override an earlier one.
const BUTTON_BASE =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border leading-none font-semibold whitespace-nowrap no-underline transition-[background,color,scale] duration-(--duration-fast) ease-out active:scale-[.98] hover:no-underline disabled:cursor-not-allowed disabled:opacity-55";

const BUTTON_VARIANTS = {
  primary: "border-transparent bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "border-border bg-surface-raised text-fg shadow-sm hover:bg-fill-hover",
  ghost: "border-transparent bg-transparent text-fg hover:bg-fill",
  quiet: "border-transparent bg-fill text-fg hover:bg-fill-hover",
} as const;

const BUTTON_SIZES = {
  lg: "min-h-11 px-4 text-sm",
  md: "min-h-10 px-4 text-sm",
  sm: "min-h-8 px-3 text-xs",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  extra?: string,
): string {
  return cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], extra);
}

const BADGE_BASE =
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-[1.6] font-medium whitespace-nowrap";

const BADGE_TONES = {
  neutral: "bg-fill text-fg-muted",
  warning: "bg-warning-subtle text-warning-text",
  success: "bg-success-subtle text-success-text",
  accent: "bg-accent-subtle text-accent-text",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function badgeClass(tone: BadgeTone = "neutral"): string {
  return cx(BADGE_BASE, BADGE_TONES[tone]);
}

export const CARD = "rounded-lg border border-border bg-surface-raised shadow-sm";

/** Neutral stage behind artwork, so the artwork carries the color. */
export const CANVAS = "rounded-xl border border-border-subtle bg-canvas";

export const NOTICE =
  "grid gap-1 rounded-lg border border-border px-5 py-4 text-fg [&_strong]:text-warning-text";

export const FIELD = "grid min-w-0 gap-2";
export const FIELD_LABEL = "text-sm font-semibold";
export const FIELD_HELP = "text-xs text-fg-muted";

const INPUT_BASE =
  "min-h-10 w-full rounded-md border border-border-control bg-bg text-fg aria-invalid:border-danger aria-invalid:shadow-[0_0_0_1px_var(--color-danger)]";
export const INPUT = cx(INPUT_BASE, "px-3 text-base");
export const INPUT_MONO = cx(INPUT_BASE, "px-3 font-mono text-sm");
export const SELECT = cx(INPUT_BASE, "select-arrow py-0 pr-8 pl-3 text-base");

/** Borderless select for toolbars. */
export const SELECT_QUIET =
  "select-arrow min-h-11 cursor-pointer rounded-md bg-transparent pr-7 pl-2 text-sm font-medium text-fg hover:bg-fill";

export const STATUS = "min-h-[1.5em] text-sm text-fg-muted";
export const STATUS_ERROR = "min-h-[1.5em] text-sm font-medium text-danger-text";
export const STATUS_SUCCESS = "min-h-[1.5em] text-sm text-success-text";

/** Segmented control and tab list track. */
export const SEGMENT_TRACK = "flex w-fit max-w-full gap-1 overflow-x-auto rounded-md bg-fill p-1";
export const SEGMENT_ITEM =
  "min-h-8 cursor-pointer rounded-sm border-0 bg-transparent px-3 text-sm font-medium whitespace-nowrap text-fg-muted aria-pressed:bg-control-selected aria-pressed:text-fg aria-pressed:shadow-sm aria-selected:bg-control-selected aria-selected:text-fg aria-selected:shadow-sm";

/** Hairline tables: rows separated by rules, with no frame or fill. */
export const TABLE_WRAP = "overflow-x-auto border-y border-border-subtle";
export const TABLE =
  "w-full border-collapse text-sm sm:[&_:is(td,th):first-child]:w-64 [&_tbody_tr:last-child_:is(td,th)]:border-b-0";
export const TH =
  "border-b border-border-subtle py-3.5 pr-6 text-left align-top font-medium whitespace-nowrap text-fg-muted";
// Code in a cell keeps its words whole so narrow columns do not split names.
export const TD =
  "border-b border-border-subtle py-3.5 pr-6 text-left align-top [&_code]:break-normal";

export const EYEBROW = "text-sm font-semibold text-accent-text";
export const LEAD = "text-lg text-fg-muted";

export const COLOR_INPUT =
  "size-10 flex-none cursor-pointer rounded-md border border-border-control bg-bg p-[3px]";
