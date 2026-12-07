import { CopyButton } from "./CopyButton";

interface CodeBlockProps {
  readonly code: string;
  /** Short title shown in the bar, e.g. a file name or language. */
  readonly title: string;
  /** Used in the copy button's accessible name. */
  readonly label?: string;
  readonly wrap?: boolean;
}

export function CodeBlock({ code, title, label, wrap = false }: CodeBlockProps) {
  return (
    <div className={wrap ? "code-block code-block--wrap" : "code-block"}>
      <div className="code-block__bar">
        <span>{title}</span>
        <CopyButton text={code} label={label ?? `${title} code`} />
      </div>
      <pre tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
