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
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-control border text-small leading-none font-medium whitespace-nowrap no-underline transition-[background,border-color,color,scale] duration-(--duration-press) ease-out active:scale-[.98] hover:no-underline disabled:cursor-not-allowed disabled:opacity-55";

const BUTTON_VARIANTS = {
  primary: "border-transparent bg-action text-on-action hover:bg-action-hover",
  secondary: "border-border bg-surface-raised text-fg hover:border-border-control",
  ghost: "border-transparent bg-transparent text-fg hover:bg-fill",
  quiet: "border-transparent bg-fill text-fg hover:bg-fill-hover",
  /** The page or item already open. */
  current: "border-transparent bg-fill-active text-fg",
} as const;

const BUTTON_SIZES = {
  standard: "min-h-control px-4",
  /** 36px tall for dense rows, with a 44px touch area. */
  compact: "touch-area min-h-control-compact px-3",
  /** As wide as it is tall, for one or two characters. */
  square: "min-h-control min-w-control px-2",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "standard",
  extra?: string,
): string {
  return cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], extra);
}

const BADGE_BASE =
  "inline-flex items-center gap-1 rounded-control px-2 py-0.5 text-caption font-medium whitespace-nowrap";

const BADGE_TONES = {
  neutral: "bg-fill text-fg-muted",
  warning: "bg-warning-subtle text-warning-text",
  success: "bg-success-subtle text-success-text",
  /** Outlined, so a state that waits for someone never looks like a button. */
  strong: "text-fg inset-ring inset-ring-border-control",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function badgeClass(tone: BadgeTone = "neutral"): string {
  return cx(BADGE_BASE, BADGE_TONES[tone]);
}

export const CARD = "rounded-panel border border-border bg-surface-raised";

/** Neutral stage behind artwork, so the artwork carries the color. */
export const CANVAS = "border border-border-subtle bg-canvas";

export const NOTICE =
  "grid gap-1 rounded-panel border border-border px-5 py-4 text-fg [&_strong]:text-warning-text";

export const FIELD = "grid min-w-0 gap-2";
export const FIELD_LABEL = "text-small font-medium";
export const FIELD_HELP = "text-caption text-fg-muted";

const INPUT_BASE =
  "min-h-control w-full rounded-control border border-border-control bg-bg text-fg aria-invalid:border-danger aria-invalid:inset-ring aria-invalid:inset-ring-danger";
export const INPUT = cx(INPUT_BASE, "px-3 text-body");
export const INPUT_MONO = cx(INPUT_BASE, "px-3 font-mono text-body");
export const SELECT = cx(INPUT_BASE, "select-arrow py-0 pr-8 pl-3 text-body");

/** Borderless select for toolbars. */
export const SELECT_QUIET =
  "select-arrow field-sizing-content min-h-control cursor-pointer rounded-control bg-transparent pr-8 pl-2 text-small font-medium text-fg hover:bg-fill";

export const STATUS = "min-h-lh text-small text-fg-muted";
export const STATUS_ERROR = "min-h-lh text-small font-medium text-danger-text";
export const STATUS_SUCCESS = "min-h-lh text-small text-success-text";

/** Segmented control and tab list. Items are compact and carry their own touch area. */
export const SEGMENT_TRACK = "-my-1 flex w-fit max-w-full gap-1 overflow-x-auto py-1";
export const SEGMENT_ITEM =
  "touch-area min-h-control-compact cursor-pointer rounded-control border-0 bg-transparent px-3 text-small font-medium whitespace-nowrap text-fg-muted transition-colors duration-(--duration-control) hover:text-fg aria-pressed:bg-fill-active aria-pressed:text-fg aria-selected:bg-fill-active aria-selected:text-fg";

/** Compact framed tables. */
export const TABLE_WRAP = "overflow-x-auto rounded-panel border border-border";
export const TABLE =
  "w-full border-collapse text-small sm:[&_:is(td,th):first-child]:w-56 [&_tbody_tr:last-child_:is(td,th)]:border-b-0";
export const TH =
  "border-b border-border-subtle bg-surface px-4 py-3 text-left align-top text-caption font-medium whitespace-nowrap text-fg-muted";
// Code in a cell keeps its words whole so narrow columns do not split names.
export const TD =
  "border-b border-border-subtle px-4 py-3 text-left align-top [&_code]:break-normal";

export const LEAD = "text-subheading text-fg-muted";

export const COLOR_INPUT =
  "size-control flex-none cursor-pointer rounded-control border border-border-control bg-bg p-1";
