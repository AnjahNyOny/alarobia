import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { EtatVendeur } from "@/lib/a-fabriquer";
import { cn } from "@/lib/utils";
import { EtatCommande } from "./etat-commande";
import { boutonBord, cellule, enTete, lienLigne, tableau } from "./kit";
import { Vignettes } from "./vignettes";

/** Une ligne de la liste, déjà écrite dans la langue de l'interface. */
export type LigneCommande = {
  id: string;
  numero: string;
  nom: string;
  /** Personne qui reçoit, pour un cadeau. */
  cadeau: string | null;
  articles: { id: string; imageUrl: string | null; customization: string | null }[];
  objets: number;
  passee: string;
  lieu: string;
  etat: EtatVendeur;
  promise: string | null;
  total: string;
  paiement: string;
};

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const second = "text-base text-muted-foreground";

function Cadeau({ nom }: { nom: string | null }) {
  const t = useTranslations("admin.orders");
  if (!nom) return null;
  return (
    <span className="mt-0.5 flex items-start gap-1.5 text-base">
      <Gift className="mt-1 size-4 shrink-0" strokeWidth={2.2} aria-hidden />
      <span className="min-w-0 wrap-anywhere">{t("giftFor", { nom })}</span>
    </span>
  );
}

/** Les commandes : tableau à partir de `lg`, lignes empilées sur téléphone. */
export function ListeCommandes({ commandes }: { commandes: LigneCommande[] }) {
  const t = useTranslations("admin.orders");
  const lien = (c: LigneCommande) => `/admin/orders/${c.id}`;
  return (
    <>
      <table className={cn(tableau, "max-lg:hidden")}>
        <thead>
          <tr>
            <th scope="col" className={enTete}>{t("colItems")}</th>
            <th scope="col" className={enTete}>{t("colCustomer")}</th>
            <th scope="col" className={enTete}>{t("colPlaced")}</th>
            <th scope="col" className={enTete}>{t("colState")}</th>
            <th scope="col" className={cn(enTete, "pr-0 text-right")}>{t("colTotal")}</th>
          </tr>
        </thead>
        <tbody>
          {commandes.map((c) => (
            <tr key={c.id} className="relative">
              <td className={cn(cellule, "xl:w-[19%]")}>
                <Vignettes items={c.articles} taille={62} className="max-xl:hidden" />
                <Vignettes items={c.articles} taille={52} max={2} className="xl:hidden" />
              </td>
              <td className={cn(cellule, "xl:w-[25%]")}>
                <Link href={lien(c)} className={cn(lienLigne, "wrap-break-word")}>{c.nom}</Link>
                <span className={cn("mt-1 block", second)}>{t("numberItems", { number: c.numero, count: c.objets })}</span>
                <Cadeau nom={c.cadeau} />
              </td>
              <td className={cn(cellule, "xl:w-[22%]")}>
                {majuscule(c.passee)}
                <span className={cn("block wrap-break-word", second)}>{c.lieu}</span>
              </td>
              <td className={cn(cellule, "xl:w-[18%]")}>
                <EtatCommande etat={c.etat} className="max-[1099px]:whitespace-normal max-[1099px]:py-1" />
                {c.promise && <span className={cn("mt-1 block", second)}>{c.promise}</span>}
              </td>
              <td className={cn(cellule, "pr-0 text-right xl:w-[16%]")}>
                <b className="text-[1.1875rem] whitespace-nowrap tabular-nums">{c.total}</b>
                <span className={cn("block whitespace-nowrap", second)}>{c.paiement}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="lg:hidden">
        {commandes.map((c) => (
          <li key={c.id} className="relative border-b border-border py-4.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Link href={lien(c)} className="text-[1.3125rem] leading-tight font-bold tracking-[-0.02em] wrap-anywhere after:absolute after:inset-0">{c.nom}</Link>
                <span className={cn("block leading-snug", second)}>{t("numberPlaced", { number: c.numero, date: c.passee })}</span>
                <Cadeau nom={c.cadeau} />
              </div>
              <b className="shrink-0 text-right text-[1.1875rem] whitespace-nowrap tabular-nums">{c.total}</b>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <Vignettes items={c.articles} className="shrink-0" />
              <div className="ml-auto max-w-full text-right">
                <EtatCommande etat={c.etat} />
                {c.promise && <span className={cn("mt-1 block leading-snug", second)}>{c.promise}</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** « Voir les plus anciennes », sous la liste. */
export function PlusAnciennes({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  const t = useTranslations("admin.orders");
  const tc = useTranslations("admin.common");
  if (pages <= 1) return null;
  return (
    <nav aria-label={tc("pagination")} className="mt-6.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
      {page < pages && <Link href={href(page + 1)} className={boutonBord}>{t("plusAnciennes")}</Link>}
      {page > 1 && <Link href={href(page - 1)} className={boutonBord}>{t("plusRecentes")}</Link>}
      <p className="text-muted-foreground tabular-nums">{tc("page", { page, pages })}</p>
    </nav>
  );
}
