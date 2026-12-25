import { useLocale, useTranslations } from "next-intl";
import { grandBouton, Section } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import { dateCommande, livraisonAVenir } from "@/lib/compte";
import { ORDER_STATUSES } from "@/lib/constants";
import { formatDate, formatPrice } from "@/lib/format";
import type { commandesDe } from "./donnees";
import { Photo } from "./photo";
import { SECTION_COMPTE, TITRE_COMPTE } from "./styles";

type Commande = Awaited<ReturnType<typeof commandesDe>>[number];

const VIGNETTES_MAX = 4;

export function Commandes({ commandes, currency }: { commandes: Commande[]; currency: string }) {
  const t = useTranslations("account");
  const ts = useTranslations("status");
  const locale = useLocale();
  const etat = (c: Commande) => {
    const connu = ORDER_STATUSES.find((s) => s === c.status);
    const status = connu ? ts(connu) : c.status;
    const jour = livraisonAVenir(c);
    return jour ? t("shippedFor", { status, date: formatDate(jour, locale, "weekday") }) : status;
  };

  return (
    <Section id="commandes" fond="bg-jaune" className={SECTION_COMPTE} aria-labelledby="commandes-titre">
      <h2 id="commandes-titre" className={TITRE_COMPTE}>
        {t("ordersTitle")}
      </h2>
      {commandes.length === 0 ? (
        <div className="mt-5 text-[1.0625rem] lg:text-lg">
          <p className="font-bold">{t("ordersEmptyTitle")}</p>
          <p className="mt-1">{t("ordersEmptyText")}</p>
          <Link href="/products" className={grandBouton(undefined, "mt-6")}>
            {t("ordersEmptyCta")}
          </Link>
        </div>
      ) : (
        // Une seule grille sur ordinateur : vignettes, prix et états s'alignent d'une commande à l'autre.
        <ul className="mt-3 lg:mt-4.5 lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto_minmax(12.5rem,auto)] lg:gap-x-7.5">
          {commandes.map((c) => (
            <li key={c.id} className="lg:col-span-full lg:grid lg:grid-cols-subgrid">
              <Link
                href={`/account/orders/${c.id}`}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1.5 rounded-2xl py-4 text-lg lg:col-span-full lg:grid-cols-subgrid"
              >
                <span className="col-span-full flex items-center lg:col-span-1">
                  {c.items.slice(0, VIGNETTES_MAX).map((i) => (
                    <Photo key={i.id} src={i.imageUrl} sizes="74px" className="w-18.5 shrink-0 rounded-[18px] ring-3 ring-jaune not-first:-ml-3.5" />
                  ))}
                  {c.items.length > VIGNETTES_MAX && (
                    <span aria-hidden className="ml-2.5 font-bold">
                      +{c.items.length - VIGNETTES_MAX}
                    </span>
                  )}
                </span>
                <span className="min-w-0">
                  <b className="block text-xl leading-tight font-bold tracking-[-0.02em] underline-offset-4 group-hover:underline lg:text-2xl">{dateCommande(c.createdAt, locale)}</b>
                  <span className="block text-[1.0625rem] font-medium">{c.number}</span>
                  <span className="sr-only">{t("itemCount", { count: c.items.length })}</span>
                </span>
                <span className="whitespace-nowrap tabular-nums lg:text-right">{formatPrice(c.totalCents, currency, locale)}</span>
                <span className="col-span-full font-[650] lg:col-span-1 lg:text-right">{etat(c)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
