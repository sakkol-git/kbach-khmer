import type { CSSProperties } from "react";
import type { BorderRender } from "kbach-khmer";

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
