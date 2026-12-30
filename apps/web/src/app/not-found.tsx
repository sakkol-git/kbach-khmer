import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "../components/Link";
import { StatePage } from "../components/StateMessage";
import { buttonClass } from "../components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.notFound");
  return { title: t("title") };
}

export default function NotFound() {
  const t = useTranslations("shell.notFound");
  return (
    <StatePage title={t("title")}>
      <p>{t("text")}</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/catalog" className={buttonClass("primary")}>
          {t("catalog")}
        </Link>
        <Link href="/" className={buttonClass("secondary")}>
          {t("home")}
        </Link>
      </div>
    </StatePage>
  );
}
