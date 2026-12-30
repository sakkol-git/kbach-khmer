import { useLocale, useTranslations } from "next-intl";
import { use } from "react";
import { CatalogList } from "../../../components/CatalogList";
import { Link } from "../../../components/Link";
import { buttonClass } from "../../../components/ui";
import { WallLink } from "../../../components/Wall";
import {
  displayName,
  shareStudyNotice,
  type CatalogEntry,
  type CategoryId,
} from "../../../lib/catalog";
import type { Neighbors } from "../../../lib/neighbors";

/** How many pieces fill one block of each kind on every screen: see globals.css. */
export const MORE_COUNT: Record<CategoryId, number> = { border: 3, pattern: 2, icon: 4, loader: 4 };

function Chevron({ d }: { readonly d: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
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

const ARROWS = [
  ["previous", "M12.5 4 6.5 10l6 6"],
  ["next", "m7.5 4 6 6-6 6"],
] as const;

const ARROW = buttonClass("ghost", "square");

/** The arrows before the pieces around this one are known, in the same place. */
export function StepsLoading() {
  return (
    <span className="flex" aria-hidden="true">
      {ARROWS.map(([way, d]) => (
        <span key={way} className={`${ARROW} opacity-55`}>
          <Chevron d={d} />
        </span>
      ))}
    </span>
  );
}

/** To the previous and the next piece of the list, in the color in use. */
export function Steps({
  near,
  search,
}: {
  readonly near: Promise<Neighbors>;
  readonly search: string;
}) {
  const t = useTranslations("asset.neighbors");
  const locale = useLocale();
  const neighbors = use(near);
  if (!neighbors.previous && !neighbors.next) return null;
  return (
    <span className="flex print:hidden">
      {ARROWS.map(([way, d]) => {
        const entry = neighbors[way];
        return entry ? (
          <WallLink
            key={way}
            id={entry.id}
            search={search}
            className={ARROW}
            label={t(way, { name: displayName(entry, locale).name })}
          >
            <Chevron d={d} />
          </WallLink>
        ) : (
          <button key={way} type="button" className={ARROW} disabled aria-label={t(`${way}None`)}>
            <Chevron d={d} />
          </button>
        );
      })}
    </span>
  );
}

/** A few more pieces of the same kind. */
export function MorePieces({
  entry,
  near,
  search,
}: {
  readonly entry: CatalogEntry;
  readonly near: Promise<Neighbors>;
  readonly search: string;
}) {
  const t = useTranslations("asset.neighbors");
  const { more } = use(near);
  if (more.length === 0) return null;
  return (
    <section
      className="collection border-t border-border-subtle print:hidden"
      aria-labelledby="more-title"
    >
      <div className="flex container-page flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-12 pb-6 lg:pt-16">
        <h2 id="more-title">{t(`more.${entry.kind}`)}</h2>
        <Link href={`/catalog?category=${entry.kind}`} className={buttonClass("secondary")}>
          {t("all")}
        </Link>
      </div>
      <CatalogList entries={more} search={search} quiet={shareStudyNotice(more)} />
    </section>
  );
}
