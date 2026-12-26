import { useTranslations } from "next-intl";
import { grandBouton } from "@/components/home/section";
import { PageVide } from "@/components/info/page-vide";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("pages");
  return (
    <PageVide titre="notFoundTitle" texte="notFoundText">
      <Link href="/" className={grandBouton("jaune", "lg:min-w-70")}>
        {t("home")}
      </Link>
    </PageVide>
  );
}
