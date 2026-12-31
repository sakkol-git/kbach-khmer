import { useTranslations } from "next-intl";
import { Code } from "./Code";
import { CopyButton } from "./CopyButton";

interface CodeBlockProps {
  readonly code: string;
  /** Short title shown in the bar, e.g. a file name or language. */
  readonly title: string;
  /** Used in the copy button's accessible name. */
  readonly label?: string;
}

export const CODE_FRAME = "border-border bg-surface min-w-0 overflow-hidden rounded-panel border";
export const CODE_BAR =
  "border-border-subtle text-fg-muted flex items-center justify-between gap-3 border-b py-1 pr-1 pl-4 text-caption";
export const CODE_PRE = "m-0 max-h-112 overflow-auto p-4 text-small [tab-size:2]";

export function CodeBlock({ code, title, label }: CodeBlockProps) {
  const t = useTranslations("shell.copy");
  return (
    <div className={CODE_FRAME}>
      <div className={CODE_BAR}>
        <span>{title}</span>
        <CopyButton text={code} label={label ?? t("code", { name: title })} />
      </div>
      <pre tabIndex={0} className={CODE_PRE}>
        <Code>{code}</Code>
      </pre>
    </div>
  );
}
