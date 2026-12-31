/** The width and height of `RosetteShape`, which is centered on 0, 0. */
export const ROSETTE_BOX = 64;

/** The mark's shapes, for use inside another drawing. */
export function RosetteShape() {
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${45 * i})`}>
          <path
            fillRule="evenodd"
            d="M0 -32 C-2 -27 -14 -19 0 -7 C14 -19 2 -27 0 -32 Z M0 -24 Q-5 -18 0 -12 Q5 -18 0 -24Z"
          />
          <path transform="rotate(22.5)" d="M0 -29 Q-4 -24 0 -18 Q4 -24 0 -29Z" />
        </g>
      ))}
      <circle r="5" />
    </>
  );
}

/** Original geometric brand mark, independent of the catalog and its review process. */
export function Rosette({ className }: { readonly className?: string }) {
  return (
    <svg className={className} viewBox="-32 -32 64 64" aria-hidden="true" fill="currentColor">
      <RosetteShape />
    </svg>
  );
}
