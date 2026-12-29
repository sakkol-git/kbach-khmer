import { cx } from "../../components/ui";

export interface ContentsEntry {
  readonly id: string;
  readonly title: string;
  readonly children?: readonly ContentsEntry[];
}

/** Links to each section and subsection, joined by a rail that steps with the depth. */
export function Contents({ entries }: { readonly entries: readonly ContentsEntry[] }) {
  const rows = entries.flatMap((entry) => [
    { ...entry, nested: false },
    ...(entry.children ?? []).map((child) => ({ ...child, nested: true })),
  ]);
  return (
    <ol className="docs-toc">
      {rows.map((row, index) => {
        const before = rows[index - 1]?.nested ?? false;
        return (
          <li
            key={row.id}
            className={cx(
              row.nested && "nested",
              row.nested && !before && "step-in",
              !row.nested && before && "step-out",
            )}
          >
            <a href={`#${row.id}`}>{row.title}</a>
          </li>
        );
      })}
    </ol>
  );
}
