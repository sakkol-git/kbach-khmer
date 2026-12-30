import { useTranslations } from "next-intl";
import { Link } from "../../../components/Link";
import type { ReactNode } from "react";

/** How the code of a published piece works, for pieces the package does not contain. */
export function ServerCodeNote({ children }: { readonly children?: ReactNode }) {
  const t = useTranslations("asset.code");
  return (
    <p className="text-small text-fg-muted">
      {t.rich("server", { link: (chunks) => <Link href="/docs#install">{chunks}</Link> })}{" "}
      {children}
    </p>
  );
}
