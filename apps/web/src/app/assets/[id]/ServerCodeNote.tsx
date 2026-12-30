import { useTranslations } from "next-intl";
import { Link } from "../../../components/Link";
import { NOTICE } from "../../../components/ui";
import type { ReactNode } from "react";

const install = (chunks: ReactNode) => <Link href="/docs#install">{chunks}</Link>;

/** Where the code of a piece in the npm package gets it. */
export function PackageCodeNote() {
  const t = useTranslations("asset.code");
  return <p className="text-small text-fg-muted">{t.rich("package", { link: install })}</p>;
}

/** How the code of a published piece works, for pieces the package does not contain. */
export function ServerCodeNote({ children }: { readonly children?: ReactNode }) {
  const t = useTranslations("asset.code");
  return (
    <p className="text-small text-fg-muted">
      {t.rich("server", { link: install })} {children}
    </p>
  );
}

/** Which code works now, for a kind of piece the published package cannot draw yet. */
export function NextVersionNote({ kind }: { readonly kind: "loader" | "pattern" }) {
  const t = useTranslations("asset.code.nextVersion");
  return <p className={NOTICE}>{t(kind)}</p>;
}
