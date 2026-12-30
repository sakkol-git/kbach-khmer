import type { CSSProperties } from "react";
import type { BorderRender, PatternRender } from "kbach-khmer";

/** Inline style that repeats a rendered border along an element, or a pattern over it. */
export function repeatedStyle(render: BorderRender | PatternRender): CSSProperties {
  return {
    backgroundImage: render.backgroundImage,
    backgroundRepeat: render.backgroundRepeat,
    backgroundSize: render.backgroundSize,
    backgroundPosition: render.backgroundPosition,
    ...("height" in render ? { height: render.height } : {}),
  };
}
