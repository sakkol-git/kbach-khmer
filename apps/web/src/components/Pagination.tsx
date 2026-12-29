import Link from "next/link";
import type { ReactNode } from "react";
import { pageItems, pageRange } from "../lib/pagination";
import { LinkPending } from "./LinkPending";
import { buttonClass, cx } from "./ui";

function Chevron({ d }: { readonly d: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

/**
 * Which items of a list are shown, and its other pages. Pages count from 0.
 * Previous and Next keep their places on the first and last page.
 */
export function Pagination({
  page,
  size,
  totalItems,
  totalPages,
  noun,
  label,
  className,
  ...go
}: {
  readonly page: number;
  /** Items per page. */
  readonly size: number;
  readonly totalItems: number;
  readonly totalPages: number;
  /** One item and several, such as ["result", "results"]. */
  readonly noun: readonly [string, string];
  /** What the pages belong to, for assistive technology. */
  readonly label: string;
  readonly className?: string;
} & ({ readonly href: (page: number) => string } | { readonly onPage: (page: number) => void })) {
  const control = (
    to: number,
    content: ReactNode,
    look: string,
    { current = false, name }: { current?: boolean; name?: string } = {},
  ) => {
    const shared = {
      className: look,
      "aria-label": name,
      "aria-current": current ? ("page" as const) : undefined,
    };
    if (to < 0 || to >= totalPages) {
      return (
        <button type="button" className={look} disabled>
          {content}
        </button>
      );
    }
    return "href" in go ? (
      <Link {...shared} href={go.href(to)}>
        <LinkPending>{content}</LinkPending>
      </Link>
    ) : (
      <button {...shared} type="button" onClick={() => go.onPage(to)}>
        {content}
      </button>
    );
  };

  return (
    <nav
      className={cx("flex flex-wrap items-center justify-between gap-x-8 gap-y-3", className)}
      aria-label={label}
    >
      <p className="text-small text-fg-muted tabular-nums">
        {pageRange({ page, size, totalItems }, noun)}
      </p>
      {totalPages > 1 ? (
        <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
          {control(
            page - 1,
            <>
              <Chevron d="M10 3 5 8l5 5" />
              Previous
            </>,
            buttonClass("secondary"),
          )}
          <span className="text-small tabular-nums sm:hidden">
            Page {page + 1} of {totalPages}
          </span>
          <ol className="m-0 flex list-none gap-1 p-0 max-sm:hidden">
            {pageItems(page, totalPages).map((item, place) => (
              <li
                key={item ?? `left-out-${place}`}
                className="grid min-w-control place-items-center"
              >
                {item === null ? (
                  <span className="text-small text-fg-muted" aria-hidden="true">
                    …
                  </span>
                ) : (
                  control(
                    item,
                    item + 1,
                    buttonClass(
                      item === page ? "current" : "ghost",
                      "square",
                      "w-full tabular-nums has-[[data-pending]]:bg-fill",
                    ),
                    { current: item === page, name: `Page ${item + 1}` },
                  )
                )}
              </li>
            ))}
          </ol>
          {control(
            page + 1,
            <>
              Next
              <Chevron d="m6 3 5 5-5 5" />
            </>,
            buttonClass("secondary"),
          )}
        </div>
      ) : null}
    </nav>
  );
}
