import { encode } from "uqr";
import { ROSETTE_BOX, RosetteShape } from "../Rosette";

/** Empty modules around the code. Cameras need them to find it. */
const EDGE = 4;
/** A corner square is 7 modules wide. */
const EYE = 7;

/** One corner square: a ring and the block inside it. */
function Eye({ x, y }: { readonly x: number; readonly y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={0.5} y={0.5} width={6} height={6} rx={1.75} fill="none" stroke="currentColor" />
      <rect x={2} y={2} width={3} height={3} rx={1} fill="currentColor" />
    </g>
  );
}

function Eyes({ size }: { readonly size: number }) {
  const far = size - EDGE - EYE;
  return (
    <>
      <Eye x={EDGE} y={EDGE} />
      <Eye x={far} y={EDGE} />
      <Eye x={EDGE} y={far} />
    </>
  );
}

/** Dark modules as one path. Touching modules join, and only free corners are round. */
function modulesPath(isDark: (x: number, y: number) => boolean, size: number): string {
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isDark(x, y)) continue;
      const up = isDark(x, y - 1);
      const right = isDark(x + 1, y);
      const down = isDark(x, y + 1);
      const left = isDark(x - 1, y);
      path +=
        `M${x} ${y + 0.5}` +
        (up || left ? "v-.5h.5" : "a.5 .5 0 0 1 .5-.5") +
        (up || right ? "h.5v.5" : "a.5 .5 0 0 1 .5.5") +
        (down || right ? "v.5h-.5" : "a.5 .5 0 0 1-.5.5") +
        (down || left ? "h-.5v-.5" : "a.5 .5 0 0 1-.5-.5") +
        "z";
    }
  }
  return path;
}

/**
 * Black on white in every theme: phone cameras need the contrast and the empty edge.
 * The mark in the middle hides about 3% of the code, and level M restores 15%.
 */
export function QrCode({
  text,
  label,
  className,
}: {
  readonly text: string;
  readonly label: string;
  readonly className?: string;
}) {
  const { data, size } = encode(text, { ecc: "M", border: EDGE });
  const middle = size / 2;
  // Odd like the code itself, so the cleared square ends between modules.
  const mark = 2 * Math.floor((size - 2 * EDGE) / 12) + 1;
  const far = size - EDGE - EYE;
  const isEye = (x: number, y: number) =>
    (x < EDGE + EYE && (y < EDGE + EYE || y >= far)) || (x >= far && y < EDGE + EYE);
  const isMark = (x: number, y: number) =>
    Math.abs(x + 0.5 - middle) < mark / 2 && Math.abs(y + 0.5 - middle) < mark / 2;
  const isDark = (x: number, y: number) => data[y]?.[x] === true && !isEye(x, y) && !isMark(x, y);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      color="black"
      className={className}
    >
      <rect width={size} height={size} fill="white" />
      <path d={modulesPath(isDark, size)} fill="currentColor" />
      <Eyes size={size} />
      <g
        fill="currentColor"
        transform={`translate(${middle} ${middle}) scale(${(mark - 1) / ROSETTE_BOX})`}
      >
        <RosetteShape />
      </g>
    </svg>
  );
}

/** The place of a code that is not there yet. It has nothing to scan. */
export function QrPlaceholder({ className }: { readonly className?: string }) {
  const size = 41;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} className={className}>
      <Eyes size={size} />
    </svg>
  );
}
