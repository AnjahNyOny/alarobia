import { useTranslations } from "next-intl";
import { Creation } from "@/components/creations/creation";
import { grandBouton, Section, tailles } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import { lienFiche } from "@/lib/creations/lien";

const NOM = "Dada";

/** Propose la tasse personnalisée en plus du produit. À n'afficher que si une tasse est en vente. */
export function AvecUneTasse({ tasse }: { tasse: { slug: string; customTextMax: number } }) {
  const t = useTranslations("fiche.tasse");
  return (
    <Section fond="bg-white" aria-labelledby="tasse-titre" className="grid items-center gap-10 lg:grid-cols-2 lg:gap-15 lg:py-22.5">
      <div>
        <h2 id="tasse-titre" className="display text-[clamp(2.5rem,12.3cqw,5rem)] lg:text-[5.55cqw]">
          {t("titre")}
        </h2>
        <p className="mt-5 mb-6.5 max-w-107 text-[1.1875rem]">{t("texte")}</p>
        <Link href={lienFiche(tasse.slug, tasse.customTextMax, NOM)} prefetch={false} className={grandBouton(undefined, "max-w-70 sm:min-w-70")}>
          {t("bouton")}
        </Link>
      </div>
      <div className="mx-auto w-[69.2cqw] max-w-80 lg:w-[29.2cqw] lg:max-w-none">
        <Creation objet="tasse" creation="debout" nom={NOM} alt={t("alt")} sizes={tailles(420, "(min-width: 463px) 320px, 69vw")} />
      </div>
    </Section>
  );
}
