import { renderLoader, type LoaderAsset } from "kbach-khmer";
import { cx } from "./ui";

/**
 * A loading animation that moves on the page and fills its box. The element
 * around it can carry `data-paused` to hold it still. The markup is the
 * package's own: validated numbers and colors, and nothing a person wrote.
 */
export function LoaderArt({
  asset,
  color,
  duration,
  value,
  label,
  className,
}: {
  readonly asset: LoaderAsset;
  readonly color: string;
  readonly duration?: number;
  /** Show this much progress instead of moving. */
  readonly value?: number | undefined;
  /** What the picture shows. Without it, the picture is hidden from assistive technology. */
  readonly label?: string;
  readonly className?: string;
}) {
  const { svg } = renderLoader(asset, {
    color,
    ...(duration === undefined ? {} : { duration }),
    ...(value === undefined ? {} : { value }),
  });
  return (
    <span
      className={cx("loader-art", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
