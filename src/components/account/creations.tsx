import Image from "next/image";
import type { creationsDe } from "./donnees";
import { useTranslations } from "next-intl";
import { Section, tailles } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import { Photo } from "./photo";
import { SECTION_COMPTE, TITRE_COMPTE } from "./styles";

type CreationAffichee = Awaited<ReturnType<typeof creationsDe>>[number];

function Carte({ creation: c }: { creation: CreationAffichee }) {
  return (
    <>
      {c.image && c.detoure ? (
        <Image src={c.image} alt="" width={600} height={600} sizes={tailles(250, "200px")} className="aspect-square w-full object-contain object-bottom" />
      ) : (
        <Photo src={c.image} sizes={tailles(250, "200px")} className="rounded-[28px]" />
      )}
      <b className="mt-3 block text-[1.0625rem] leading-snug font-bold break-words underline-offset-4 group-hover:underline">{c.titre}</b>
      {c.objet && <span className="mt-0.5 block leading-snug break-words">{c.objet}</span>}
    </>
  );
}

/** Rangée des créations du client : la largeur des images ne dépend pas de leur nombre. */
export function Creations({ creations }: { creations: CreationAffichee[] }) {
  const t = useTranslations("account");
  return (
    <Section id="creations" fond="bg-white" className={SECTION_COMPTE} aria-labelledby="creations-titre">
      <h2 id="creations-titre" className={TITRE_COMPTE}>
        {t("creationsTitle")}
      </h2>
      <p className="mt-3 text-[1.0625rem] lg:text-lg">{t("creationsText")}</p>
      {/* tabIndex : la rangée défile aussi au clavier. */}
      <div role="region" aria-labelledby="creations-titre" tabIndex={0} className="relative -mx-4 mt-6 overflow-x-auto px-4 py-1.5 focus-visible:outline-offset-[-3px] focus-visible:shadow-none sm:-mx-6 sm:px-6 lg:-mx-10 lg:mt-7 lg:px-10">
        <ul className="flex w-max gap-5.5 lg:gap-7">
          {creations.map((c) => (
            <li key={c.id} className="w-50 shrink-0 lg:w-[17.36cqw]">
              {c.slug ? (
                <Link href={`/products/${c.slug}`} className="group block rounded-[28px]">
                  <Carte creation={c} />
                </Link>
              ) : (
                <Carte creation={c} />
              )}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
