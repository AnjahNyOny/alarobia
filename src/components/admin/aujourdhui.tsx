import Image from "next/image";
import { useTranslations } from "next-intl";
import { markPaid } from "@/actions/admin/orders";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { HaronaRempli, motDuHarona, type ObjetDuHarona } from "@/components/store/harona-rempli";
import { Link } from "@/i18n/navigation";
import type { ColorisHarona } from "@/lib/creations/harona";
import { cn } from "@/lib/utils";
import { ConfirmAction } from "./actions";
import { lienTexte, PleineLargeur, Puces, Titre } from "./kit";
import type { Vignette } from "./produits";
import { Histogramme, type JourVendu } from "./ventes";

/** Une commande de la rangée, déjà écrite dans la langue de l'interface. */
export type HaronaDuJour = {
  id: string;
  /** Pour qui, sous le dessin ; `prenom` : sur le dessin. */
  nom: string;
  prenom: string;
  objets: ObjetDuHarona[];
  /** Nombre de commandes passées avant celle-ci : sa couleur, la même tous les jours, diffère de celle de ses voisines. */
  rang: number;
} & ({ type: "paiement"; montant: string; moyen: string; reference: string } | { type: "travail"; travail: string; promis: string | null; retard: string | null });

/** Le harona rouge se perdrait sur le fond orange. */
const COLORIS: { coloris: ColorisHarona; encre: string }[] = [
  { coloris: "lilas", encre: "#111111" },
  { coloris: "bleu", encre: "#ffffff" },
  { coloris: "rose", encre: "#ffffff" },
  { coloris: "jaune", encre: "#111111" },
  { coloris: "vert", encre: "#ffffff" },
];

const TITRE = "titre-aujourdhui";
/** Au plus : tous sur téléphone, où la rangée défile ; sur grand écran, ceux qui tiennent. */
export const HARONAS_MAX = 6;
const HARONAS_LARGE = 4;
const nomLien = "text-[1.3125rem] leading-tight font-bold tracking-[-0.02em] underline decoration-[1.5px] underline-offset-4 wrap-anywhere hover:decoration-[3px]";

/** Haut de l'écran : ce qu'il reste à faire, et un harona par commande, rempli de ses objets. `total` : toutes les commandes en attente. */
export function HaronasDuJour({ titre, phrase, haronas, total }: { titre: React.ReactNode; phrase: string; haronas: HaronaDuJour[]; total: number }) {
  const t = useTranslations("admin.dashboard");
  return (
    <PleineLargeur fond="orange" className="-mt-6.5 pt-7 pb-5.5 md:-mt-9 md:pt-11 md:pb-7.5">
      <HaronaFormes />
      {/* Reçoit le focus après « C'est arrivé » : la commande a pu changer de place, le titre dit où on en est. */}
      <h1 id={TITRE} tabIndex={-1} className="display text-[3.375rem] outline-none max-[359px]:text-5xl md:text-[5rem] xl:text-[6.5rem]">
        {titre}
      </h1>
      <p className="mt-4 text-lg leading-snug">{phrase}</p>
      {haronas.length === 0 ? (
        <HaronaRempli objets={[]} sizes="1px" className="mt-8 w-46 md:w-56.5" />
      ) : (
        <ul className="relative -mx-5 flex gap-7.5 overflow-x-auto px-5 pb-1.5 [scrollbar-width:none] md:-mx-11 md:px-11 xl:mx-0 xl:grid xl:grid-cols-4 xl:gap-[clamp(1.5rem,4.5vw,4.375rem)] xl:overflow-visible xl:px-0">
          {haronas.map((h, i) => (
            <li key={h.id} className={cn("w-59 shrink-0 pt-27 xl:w-auto xl:min-w-0 xl:pt-[46%]", i >= HARONAS_LARGE && "xl:hidden")}>
              <Dessin harona={h} loading={i < 2 ? "eager" : "lazy"} />
              <div className="mt-3.5 text-[1.0625rem] leading-[1.35]">{h.type === "paiement" ? <Paiement harona={h} /> : <Travail harona={h} />}</div>
            </li>
          ))}
        </ul>
      )}
      {total > HARONAS_LARGE && (
        <Link href="/admin/orders" className={cn(lienTexte, "mt-4 text-[1.0625rem]", total <= HARONAS_MAX && "max-xl:hidden")}>
          {t("toutes")}
        </Link>
      )}
    </PleineLargeur>
  );
}

/** Tant que le paiement n'est pas vérifié, le harona n'est qu'une ombre. */
function Dessin({ harona: h, loading }: { harona: HaronaDuJour; loading: "eager" | "lazy" }) {
  const commun = { objets: h.objets, sizes: "(min-width: 1280px) 140px, 130px", loading };
  if (h.type === "paiement") return <HaronaRempli {...commun} className="opacity-20 brightness-0" />;
  return <HaronaRempli {...commun} {...COLORIS[h.rang % COLORIS.length]} mot={motDuHarona(h.prenom)} />;
}

function Travail({ harona: h }: { harona: Extract<HaronaDuJour, { type: "travail" }> }) {
  const t = useTranslations("admin.dashboard");
  return (
    <>
      <Link href={`/admin/orders/${h.id}`} className={cn(nomLien, "relative after:absolute after:-inset-y-2.5 after:inset-x-0")}>{t("pour", { nom: h.nom })}</Link>
      <p className="mt-0.5">
        {h.retard && <b className="block font-bold">{h.retard}</b>}
        {h.travail}
        {h.promis && (
          <>
            ,<br />
            {h.promis}
          </>
        )}
      </p>
    </>
  );
}

function Paiement({ harona: h }: { harona: Extract<HaronaDuJour, { type: "paiement" }> }) {
  const t = useTranslations("admin.dashboard");
  const { nom, montant, moyen, reference } = h;
  const lien = `/admin/orders/${h.id}`;
  return (
    <>
      <Link href={lien} className={cn(nomLien, "relative after:absolute after:-inset-y-2.5 after:inset-x-0")}>{t("aPaye", { nom })}</Link>
      <p className="mt-0.5">
        {t("montantPar", { montant, moyen })}
        <span className="block wrap-anywhere">{t("reference", { reference })}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <ConfirmAction
          action={markPaid.bind(null, h.id)}
          title={t("confirmTitre", { nom })}
          description={t("confirmTexte", { montant, moyen, reference })}
          confirmLabel={t("arrive")}
          cancelLabel={t("confirmNon")}
          ariaLabel={t("arriveDe", { nom })}
          variant="default"
          size="xl"
          danger={false}
          focusAfter={TITRE}
          className="cursor-pointer px-4.5 text-base font-semibold"
        >
          {t("arrive")}
        </ConfirmAction>
        <Link href={lien} aria-label={t("pasRecuDe", { nom })} className={lienTexte}>{t("pasRecu")}</Link>
      </div>
    </>
  );
}

export type Chiffre = { label: string; valeur: string; note: string };
export type Vendu = { cle: string; nom: string; image: Vignette; vendus: number; montant: string };

/** Les ventes de la période : quatre chiffres, le détail par jour, et les produits qui rapportent le plus. */
export function Ventes({ periode, periodes, chiffres, resume, histogramme, meilleurs }: { periode: number; periodes: readonly number[]; chiffres: Chiffre[]; resume: string | null; histogramme: { jours: JourVendu[]; meilleur: string; debut: string; fin: string }; meilleurs: Vendu[] }) {
  const t = useTranslations("admin.dashboard");
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-11 pt-6.5 pb-12 md:pt-13.5 md:pb-16 xl:grid-cols-[minmax(0,1fr)_20.625rem] xl:gap-15">
      <section aria-labelledby="ventes" className="@container">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 id="ventes" className="display text-[2.625rem] md:text-[3.5rem]">{t("ventes")}</h2>
          <Puces puces={periodes.map((p) => ({ value: String(p), label: t("days", { count: p }), href: p === 30 ? "/admin" : `/admin?p=${p}` }))} current={String(periode)} label={t("period")} />
        </div>
        <dl className="mt-4.5 grid grid-cols-2 gap-x-6.5 gap-y-5.5 max-[359px]:gap-x-4 md:mt-6 @min-[42rem]:grid-cols-[1.35fr_1fr_1fr_1fr]">
          {chiffres.map((c) => (
            <div key={c.label}>
              <dt className="text-[1.0625rem] leading-snug @min-[42rem]:whitespace-nowrap">{c.label}</dt>
              <dd className="mt-1 mb-0.5 text-[1.75rem] leading-[1.1] font-extrabold tracking-[-0.035em] whitespace-nowrap max-[359px]:text-2xl md:text-[2.125rem]">{c.valeur}</dd>
              <dd className="text-[0.9375rem] leading-[1.45] text-muted-foreground">{c.note}</dd>
            </div>
          ))}
        </dl>
        {resume ? (
          <>
            <p className="sr-only">{resume}</p>
            <Histogramme {...histogramme} nom={t("graphique")} />
          </>
        ) : (
          <p className="mt-6 border-t border-border pt-4 text-[1.0625rem]">{t("noSales")}</p>
        )}
      </section>
      {meilleurs.length > 0 && (
        <section aria-labelledby="mieux">
          <h2 id="mieux" className="display text-4xl leading-[0.95] md:text-[2.5rem]">{t("mieux")}</h2>
          <p className="mt-2 text-[1.0625rem] text-muted-foreground">{t("surJours", { count: periode })}</p>
          <ol className="mt-4">
            {meilleurs.map((p) => (
              <li key={p.cle} className="grid min-h-17 grid-cols-[3.875rem_minmax(0,1fr)_auto] items-center gap-4 text-[1.0625rem] leading-snug max-[359px]:gap-2.5">
                <Objet image={p.image} sizes="62px" className="max-h-15 max-w-15.5" cadre="size-14 rounded-xl" boite="justify-center" />
                <span className="min-w-0 py-1">
                  <b className="font-bold wrap-break-word">{p.nom}</b>
                  <span className="block text-muted-foreground">{t("sold", { count: p.vendus })}</span>
                </span>
                <b className="font-bold whitespace-nowrap tabular-nums">{p.montant}</b>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export type StockBas = { cle: string; produit: string; nom: string; image: Vignette; stock: number };

/** Ce qu'il faut refaire bientôt. `reste` : il y en a d'autres que ceux montrés. */
export function BientotEpuise({ articles, reste }: { articles: StockBas[]; reste: boolean }) {
  const t = useTranslations("admin.dashboard");
  if (articles.length === 0) return null;
  return (
    <PleineLargeur fond="jaune" aria-labelledby="epuise" className="-mb-6.5 pt-6.5 pb-12 md:-mb-9 md:py-12.5">
      <Titre id="epuise" className="md:[&_h2]:text-[3.5rem]">{t("epuise")}</Titre>
      <ul className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3.5 md:mt-5 md:grid-cols-4 md:gap-6">
        {articles.map((a) => (
          <li key={a.cle}>
            <Link href={`/admin/products/${a.produit}`} className="group flex items-center gap-3.5 text-[1.0625rem] leading-[1.35] md:flex-col md:items-start">
              <Objet image={a.image} sizes="108px" className="max-h-25 max-w-21 md:max-h-32.5 md:max-w-27" cadre="size-21 rounded-2xl md:size-27" boite="w-23 justify-center md:h-32.5 md:w-auto md:items-end md:justify-start" />
              <span className="min-w-0">
                <b className="font-bold">{a.stock === 0 ? t("outOfStock") : t("left", { count: a.stock })}</b>
                <span className="block underline decoration-transparent underline-offset-4 wrap-break-word group-hover:decoration-current">{a.nom}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {reste && <Link href="/admin/products?f=bas" className={cn(lienTexte, "mt-5 text-[1.0625rem]")}>{t("toutStock")}</Link>}
    </PleineLargeur>
  );
}

/** Un objet détouré se pose tel quel, une photo garde un cadre arrondi. Décoratif, le nom est écrit à côté. */
function Objet({ image, sizes, className, cadre, boite }: { image: Vignette; sizes: string; className: string; cadre: string; boite: string }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center", boite)}>
      {image && <Image src={image.src} alt="" width={image.largeur} height={image.hauteur} sizes={sizes} loading="lazy" className={image.detouree ? cn("h-auto w-auto", className) : cn("object-cover", cadre)} />}
    </span>
  );
}
