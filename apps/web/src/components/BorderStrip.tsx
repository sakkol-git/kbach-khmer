import type { CSSProperties } from "react";
import type { BorderRender } from "kbach-khmer";
import { cx } from "./ui";

/** Inline style that repeats a rendered border tile across an element. */
export function borderStyle(render: BorderRender): CSSProperties {
  return {
    backgroundImage: render.backgroundImage,
    backgroundRepeat: render.backgroundRepeat,
    backgroundSize: render.backgroundSize,
    backgroundPosition: render.backgroundPosition,
    height: render.height,
  };
}

interface BorderStripProps {
  readonly render: BorderRender;
  /** Accessible name. Omit for a purely decorative strip (hidden from assistive technology). */
  readonly label?: string;
  readonly className?: string;
}

/** A full-width strip showing one row of a rendered border. */
export function BorderStrip({ render, label, className }: BorderStripProps) {
  const classes = cx("block w-full", className);
  if (label) {
    return <div className={classes} style={borderStyle(render)} role="img" aria-label={label} />;
  }
  return <div className={classes} style={borderStyle(render)} aria-hidden="true" />;
}
