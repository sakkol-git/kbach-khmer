import type { ReactNode } from "react";
import { LEAD, TABLE, TABLE_WRAP, TD, TH, cx } from "../../components/ui";

/** One documentation page: its title and lead, then its sections. */
export function DocsPage({
  title,
  lead,
  facts,
  children,
}: {
  readonly title: string;
  readonly lead: ReactNode;
  readonly facts?: readonly (readonly [string, string])[];
  readonly children: ReactNode;
}) {
  return (
    <>
      <header className="docs-header">
        <h1 className="text-title">{title}</h1>
        <p className={cx(LEAD, "mt-4 max-w-[56ch]")}>{lead}</p>
        {facts ? (
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-small">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="text-fg-muted">{term}</dt>
                <dd className="m-0 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </header>
      <div className="docs-content">{children}</div>
    </>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section id={id} className="docs-section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-heading">
        <a href={`#${id}`} className="text-inherit no-underline hover:underline">
          {title}
        </a>
      </h2>
      {children}
    </section>
  );
}

/** A table of short rows with a heading for each column. */
export function Table({
  label,
  columns,
  rows,
}: {
  readonly label: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <div className={TABLE_WRAP} tabIndex={0} role="region" aria-label={label}>
      <table className={TABLE}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className={TH}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, row) => (
            <tr key={row}>
              {cells.map((cell, column) => (
                <td key={column} className={TD}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
