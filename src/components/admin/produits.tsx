"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { setStock } from "@/actions/admin/stock";
import { Link, useRouter } from "@/i18n/navigation";
import { COLORS } from "@/lib/colors";
import { isStockColor, LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { ajouterGeste, stockAffiche, type Geste } from "@/lib/liste-produits";
import { cn } from "@/lib/utils";
import { colorsOf, sizesOf } from "@/lib/variants";
import { stockSummary } from "@/lib/variant-choice";
import { cellule, lienTexte, Pastille } from "./kit";

/** Un article dans une liste : l'objet détouré se pose tel quel, une photo garde un cadre arrondi. Décoratif, le nom est écrit à côté. */
export function VignetteProduit({ vignette, className }: { vignette: Vignette; className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-21.5 w-19.5 items-center justify-center lg:w-21", className)}>
      {vignette && <Image src={vignette.src} alt="" width={vignette.largeur} height={vignette.hauteur} sizes="90px" className={vignette.detouree ? "h-auto max-h-full w-auto max-w-full" : "size-19 rounded-[1.125rem] object-cover"} />}
    </span>
  );
}
export type Vignette = { src: string; largeur: number; hauteur: number; detouree: boolean } | null;

/** Filtre par rayon, discret : il change l'adresse dès qu'on choisit. */
export function FiltreRayon({ rayon, rayons, params }: { rayon: string; rayons: { id: string; name: string }[]; params: Record<string, string | undefined> }) {
  const t = useTranslations("admin.products");
  const router = useRouter();
  return (
    <span className="relative inline-flex max-w-full items-center">
      <select
        aria-label={t("categoryFilter")}
        value={rayon}
        onChange={(ev) => {
          const suite = new URLSearchParams(Object.entries({ ...params, category: ev.target.value }).flatMap(([k, v]) => (v ? [[k, v]] : [])));
          router.push(suite.size ? `/admin/products?${suite}` : "/admin/products");
        }}
        className="min-h-11 max-w-full cursor-pointer appearance-none truncate bg-transparent pr-7 text-base font-semibold underline decoration-[1.5px] underline-offset-4"
      >
        <option value="">{t("allCategories")}</option>
        {rayons.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-0 size-5" strokeWidth={2.4} aria-hidden />
    </span>
  );
}

type Case = { id: string; label: string; color: string; stock: number };
/** Produit sans taille ni couleur : son stock est sur le produit, pas dans une case. */
const UNIQUE = "";
/** Attente avant d'envoyer des clics : ceux qui se suivent ne font qu'un envoi. */
const PAUSE_MS = 450;

/** Stock affiché tout de suite, enregistré ensuite, un envoi à la fois. Un refus remet la valeur de la base et le dit. */
function useStock(productId: string, total: number, cases: Case[], rafraichir: boolean) {
  const t = useTranslations("admin.products");
  const router = useRouter();
  const depart = () => Object.fromEntries(cases.length ? cases.map((c) => [c.id, c.stock]) : [[UNIQUE, total]]);
  const [enregistre, setEnregistre] = useState<Record<string, number>>(depart);
  const [recu, setRecu] = useState({ cases, total });
  // Nouvelles valeurs du serveur (une commande est passée, un autre écran a changé le stock).
  if (recu.cases !== cases || recu.total !== total) {
    setRecu({ cases, total });
    setEnregistre(depart());
  }

  const [file, setFile] = useState<Geste[]>([]);
  // La même file, lue par l'envoi en cours, qui vit plus longtemps qu'un affichage.
  const attente = useRef<Geste[]>([]);
  const enCours = useRef(false);
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const garder = (suite: Geste[]) => {
    attente.current = suite;
    setFile(suite);
  };

  const envoyer = async () => {
    clearTimeout(minuteur.current);
    if (enCours.current || attente.current.length === 0) return;
    enCours.current = true;
    let joint = true;
    while (attente.current.length > 0) {
      const { cle, ...geste } = attente.current[0];
      const res = await setStock({ productId, variantId: cle || undefined, ...geste }).catch(() => null);
      joint = res !== null;
      const stock = res?.stock;
      if (stock !== undefined) setEnregistre((avant) => ({ ...avant, [cle]: stock }));
      garder(attente.current.slice(1));
      if (!res) toast.error(t("stockFailed"));
      else if (res.error) toast.error(res.error);
    }
    enCours.current = false;
    // Hors ligne, rafraîchir ferait quitter la page pour celle d'erreur du navigateur.
    if (rafraichir && joint) router.refresh();
  };

  const partir = useEffectEvent(envoyer);
  // Un geste ailleurs peut quitter la page : les clics en attente partent tout de suite. Une fois sur la page suivante,
  // Next ne transmettrait plus l'action (le vendeur verrait seulement l'échec).
  useEffect(() => {
    const ailleurs = (ev: Event) => {
      if (!(ev.target instanceof Element && ev.target.closest("[data-pas]"))) void partir();
    };
    document.addEventListener("pointerdown", ailleurs, true);
    document.addEventListener("focusin", ailleurs);
    return () => {
      document.removeEventListener("pointerdown", ailleurs, true);
      document.removeEventListener("focusin", ailleurs);
      void partir();
    };
  }, []);

  const demander = (geste: Geste) => {
    garder(ajouterGeste(attente.current, geste, enCours.current && attente.current.length === 1));
    clearTimeout(minuteur.current);
    if ("delta" in geste) minuteur.current = setTimeout(envoyer, PAUSE_MS);
    else void envoyer();
  };
  return { valeur: (cle: string) => stockAffiche(enregistre[cle] ?? 0, file, cle), demander };
}

/** Quantité saisie : elle part quand on quitte le champ ou avec Entrée, avec la valeur qui était affichée au début de la saisie. */
function Quantite({ label, cle, valeur, demander, className }: { label: string; cle: string; valeur: number; demander: (geste: Geste) => void; className?: string }) {
  const [saisie, setSaisie] = useState<{ texte: string; avant: number } | null>(null);
  const valider = () => {
    if (!saisie) return;
    setSaisie(null);
    if (saisie.texte !== "" && Number(saisie.texte) !== saisie.avant) demander({ cle, stock: Number(saisie.texte), avant: saisie.avant });
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={7}
      aria-label={label}
      value={saisie?.texte ?? valeur}
      onFocus={(ev) => ev.target.select()}
      onChange={(ev) => setSaisie({ texte: ev.target.value.replace(/\D/g, ""), avant: saisie?.avant ?? valeur })}
      onBlur={valider}
      onKeyDown={(ev) => {
        if (ev.key === "Enter") valider();
        if (ev.key === "Escape") setSaisie(null);
      }}
      className={cn("h-11 rounded-[0.875rem] border-2 border-[#767676] bg-white px-0 text-center font-bold tabular-nums", className)}
    />
  );
}

const rond = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-foreground hover:bg-foreground hover:text-background aria-disabled:cursor-default aria-disabled:border-[#767676] aria-disabled:bg-transparent aria-disabled:text-[#767676]";
const alerte = "text-[#a8260b]";

export type ProduitListe = {
  id: string;
  nom: string;
  rayon: string;
  brouillon: string | null;
  /** « Malgache à traduire », quand il reste des champs vides. */
  aTraduire: string | null;
  vignette: Vignette;
  prix: { montant: string; barre: string | null; detail: string | null };
  /** « Broderie cachée : mesurez… », quand le client ne la voit pas. */
  broderie: string | null;
  stock: number;
  cases: Case[];
};

/**
 * Une ligne de la liste : tableau à partir de `lg`, vignette et texte côte à côte en dessous. Le même balisage pour les
 * deux, parce que le stock s'y modifie : les rôles sont écrits, `display` les retirerait.
 */
export function LigneProduit({ produit: p, rafraichir }: { produit: ProduitListe; rafraichir: boolean }) {
  const t = useTranslations("admin.products");
  const couleur = useTranslations("customizer.colors");
  const locale = useLocale();
  const panneau = useId();
  const [ouvert, setOuvert] = useState(false);
  const { valeur, demander } = useStock(p.id, p.stock, p.cases, rafraichir);

  const cases = p.cases.map((c) => ({ ...c, stock: valeur(c.id) }));
  const total = cases.length ? cases.reduce((somme, c) => somme + c.stock, 0) : valeur(UNIQUE);
  const parTaille = sizesOf(cases).length > 1;
  const couleurs = colorsOf(cases);
  const { sizes, soldOut } = stockSummary(cases);
  const bas = total <= LOW_STOCK_THRESHOLD;
  const etat = total === 0 ? t("outOfStock") : bas ? t("lowStock") : soldOut.length > 0 ? t("soldOutIn", { colors: soldOut.map((c) => couleur(c).toLocaleLowerCase(locale)).join(", ") }) : null;
  const fiche = `/admin/products/${p.id}`;
  const minuscule = p.rayon.charAt(0).toLocaleLowerCase(locale) + p.rayon.slice(1);
  const nombre = cn("text-[1.1875rem] font-bold tabular-nums", bas && alerte);
  const lien = cn(lienTexte, "min-w-0 text-base");
  const td = cn(cellule, "max-lg:block max-lg:border-0 max-lg:p-0");
  const unique = cases[0];
  const cleUnique = unique?.id ?? UNIQUE;

  let stock: React.ReactNode;
  if (parTaille || (couleurs.length === 0 && cases.length > 1)) {
    const texte = t(couleurs.length ? "bySizeColor" : "bySize");
    stock = (
      <span className="flex flex-wrap items-center gap-x-4">
        <b className={nombre}>{total}</b>
        <Link href={`${fiche}#titre-stock`} aria-label={`${texte}, ${p.nom}`} className={lien}>
          {texte}
        </Link>
      </span>
    );
  } else if (couleurs.length > 0) {
    stock = (
      <span className="flex flex-wrap items-center gap-x-4">
        <b className={nombre}>{total}</b>
        <button type="button" aria-expanded={ouvert} aria-controls={panneau} aria-label={`${t("byColor")}, ${p.nom}`} onClick={() => setOuvert(!ouvert)} className={lien}>
          {t("byColor")}
        </button>
      </span>
    );
  } else {
    stock = (
      <div role="group" data-pas aria-label={t("stockFor", { name: p.nom })} className="flex items-center gap-1">
        <button type="button" aria-label={t("less", { name: p.nom })} aria-disabled={total === 0 || undefined} onClick={() => total > 0 && demander({ cle: cleUnique, delta: -1 })} className={rond}>
          <Minus className="size-4" strokeWidth={3} aria-hidden />
        </button>
        <Quantite label={t("stockFor", { name: p.nom })} cle={cleUnique} valeur={total} demander={demander} className={cn("text-[1.1875rem]", total > 9999 ? "w-22" : "w-15", bas && alerte)} />
        <button type="button" aria-label={t("more", { name: p.nom })} onClick={() => demander({ cle: cleUnique, delta: 1 })} className={rond}>
          <Plus className="size-4" strokeWidth={3} aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <>
      <tr role="row" className={cn("max-lg:grid max-lg:grid-cols-[4.875rem_minmax(0,1fr)] max-lg:gap-x-4 max-lg:py-4.5 lg:hover:bg-[#f7f7f7]", !ouvert && "max-lg:border-b")}>
        <td role="cell" className={cn(td, "max-lg:row-span-2 max-lg:self-center")}>
          <VignetteProduit vignette={p.vignette} />
        </td>
        <td role="cell" className={cn(td, "min-w-0")}>
          <div className="flex flex-wrap items-center gap-x-2">
            <Link href={fiche} className="inline-block min-h-7.5 min-w-0 py-0.5 text-xl leading-tight font-bold tracking-[-0.02em] wrap-anywhere decoration-[1.5px] underline-offset-[5px] hover:decoration-[3px] max-lg:hover:underline lg:text-[1.1875rem] lg:underline">
              {p.nom}
            </Link>
            {p.brouillon && <Pastille ton="gris">{p.brouillon}</Pastille>}
          </div>
          <p className="text-base leading-normal lg:hidden">
            {p.prix.montant}, <span className="text-muted-foreground">{minuscule}</span>
          </p>
          <p className="text-base leading-normal text-muted-foreground max-lg:hidden">{p.rayon}</p>
          {p.aTraduire && <p className="text-base leading-normal text-muted-foreground">{p.aTraduire}</p>}
          {p.broderie && (
            <Link href={`${fiche}#titre-tailles`} className="inline-flex min-h-11 items-center text-base leading-snug font-semibold underline decoration-[1.5px] underline-offset-4 hover:decoration-[3px]">
              {p.broderie}
            </Link>
          )}
        </td>
        <td role="cell" className={cn(td, "leading-normal max-lg:hidden")}>
          <b className="whitespace-nowrap">{p.prix.montant}</b>
          {p.prix.barre && <s className="ml-2 text-base whitespace-nowrap text-muted-foreground">{p.prix.barre}</s>}
          {p.prix.detail && <p className="text-base text-muted-foreground">{p.prix.detail}</p>}
        </td>
        <td role="cell" className={cn(td, "min-w-0 max-lg:col-start-2 max-lg:pt-2")}>
          {stock}
          {parTaille && total > 0 && (
            <p className="text-base leading-snug">
              {sizes.map((s, i) => (
                <span key={s.label}>
                  {i > 0 && ", "}
                  {s.stock <= LOW_STOCK_THRESHOLD ? <b className={cn("whitespace-nowrap", alerte)}>{`${s.label} ${s.stock}`}</b> : <span className="whitespace-nowrap">{`${s.label} ${s.stock}`}</span>}
                </span>
              ))}
            </p>
          )}
          {etat && <p className={cn("text-base leading-snug font-semibold", alerte)}>{etat}</p>}
        </td>
      </tr>
      {ouvert && (
        <tr role="row" className="max-lg:block max-lg:border-b">
          <td role="cell" colSpan={4} className="pb-6.5 max-lg:block max-lg:pb-4.5 lg:border-b">
            <div id={panneau} className="grid grid-cols-[repeat(auto-fill,minmax(9.375rem,1fr))] gap-x-3.5 gap-y-2.5 rounded-[1.75rem] bg-muted px-3.5 py-4 lg:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] lg:gap-x-6.5 lg:gap-y-3 lg:px-6.5 lg:py-5.5">
              {cases.map((c) => {
                const nom = isStockColor(c.color) ? couleur(c.color) : c.color;
                return (
                  <label key={c.id} className="flex min-w-0 items-center gap-2 text-[0.9375rem] leading-tight font-semibold lg:text-base">
                    <span aria-hidden className="size-4.5 shrink-0 rounded-full ring-1 ring-black/40 ring-inset" style={{ background: isStockColor(c.color) ? COLORS[c.color] : undefined }} />
                    <span className="min-w-0 flex-1 wrap-anywhere">{nom}</span>
                    <Quantite label={t("stockFor", { name: `${p.nom}, ${nom.toLocaleLowerCase(locale)}` })} cle={c.id} valeur={c.stock} demander={demander} className={cn("w-13 shrink-0 text-lg lg:w-15", c.stock === 0 && "bg-[#ffe3db] text-[#a8260b]")} />
                  </label>
                );
              })}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
