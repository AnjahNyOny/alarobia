"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ajouterCreation } from "@/actions/etabli";
import { useCartUI } from "@/components/store/cart-context";
import { cleanText } from "@/lib/customization";
import { calqueChoisi, caseDe, couleurDe, enAttente, estBrode, garnie, ongletsDe, facesDe, MAX_CALQUES, quantiteMax, regleUnCalque, type CalqueAtelier } from "@/lib/etabli/atelier";
import { glyphesPrets } from "@/lib/etabli/fil";
import { devis as calculer } from "@/lib/etabli/prix";
import { POLICES, type ClePolice } from "@/lib/creations/polices";
import { decrireSupplement } from "@/lib/etabli/resume";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { effacer } from "./brouillon";
import { Avis, Bascule, bouton, lien } from "./commandes";
import { useEtabli } from "./contexte";
import { fabriquer, type Fichiers } from "./fabriquer";
import { Panneau } from "./panneaux";
import { Relecture } from "./relecture";
import { Scene, SceneRelue } from "./scene";

const CLES_POLICES = Object.keys(POLICES) as ClePolice[];

/** Nom d'un calque, pour le choisir. */
function useNomDe() {
  const t = useTranslations("etabli.calques");
  const formes = useTranslations("creation.formes");
  const dessins = useTranslations("creation.dessins");
  const univers = useTranslations("creation.resume.univers");
  return (c: CalqueAtelier) => {
    switch (c.type) {
      case "texte":
        return cleanText(c.texte) || t("vide");
      case "photo":
        return t("photo");
      case "forme":
        return formes(c.forme);
      case "dessin":
        return dessins(c.dessin);
      case "univers":
        return univers(c.design);
    }
  };
}

/**
 * Hauteur de l'écran : la fenêtre, moins l'annonce au-dessus de l'en-tête. Quand le clavier d'un iPhone s'ouvre, `dvh` ne
 * change pas : la hauteur vraiment visible est alors écrite à la place.
 */
function useHauteur() {
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const s = section.current;
    if (!s) return;
    const mesurer = () => {
      s.style.setProperty("--decalage", `${s.getBoundingClientRect().top + window.scrollY}px`);
      const vue = window.visualViewport;
      const clavier = vue && vue.scale === 1 && window.innerHeight - vue.height > 120 && s.contains(document.activeElement);
      if (clavier) s.style.setProperty("--fenetre", `${vue.height}px`);
      else s.style.removeProperty("--fenetre");
    };
    mesurer();
    window.addEventListener("resize", mesurer);
    window.visualViewport?.addEventListener("resize", mesurer);
    return () => {
      window.removeEventListener("resize", mesurer);
      window.visualViewport?.removeEventListener("resize", mesurer);
    };
  }, []);
  return section;
}

function Onglets() {
  const t = useTranslations("etabli.onglets");
  const { etat, agir, produit, ctx } = useEtabli();
  const liste = useRef<HTMLDivElement>(null);
  const onglets = ongletsDe(produit, ctx.produits.length);
  /** Avec le tressage, huit onglets : resserrés pour tenir sur la même ligne. */
  const serre = onglets.length > 7;
  const clavier = (e: KeyboardEvent) => {
    const i = onglets.indexOf(etat.onglet);
    const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: onglets.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    const vers = onglets[(n + onglets.length) % onglets.length];
    agir({ type: "onglet", onglet: vers });
    liste.current?.querySelector<HTMLElement>(`#etabli-onglet-${vers}`)?.focus();
  };
  return (
    <div className="relative shrink-0 rounded-t-[30px] bg-white pt-1 tres-court:hidden lg:absolute lg:top-[clamp(6rem,14.9cqh,8.375rem)] lg:left-10 lg:z-5 lg:rounded-none lg:bg-transparent lg:p-0">
      <div
        ref={liste}
        role="tablist"
        aria-label={t("label")}
        onKeyDown={clavier}
        // Sur téléphone, tous les onglets tiennent sur une ligne. S'ils sont trop longs (texte agrandi), la rangée passe à la
        // ligne plutôt que d'en cacher.
        className={cn("flex flex-wrap justify-between px-2.5 max-[374px]:px-1.5 max-[339px]:px-0.5 sm:justify-start sm:gap-x-3 sm:px-6 lg:flex-col lg:items-start lg:gap-0 lg:p-0", serre && "max-sm:px-1.5")}
      >
        {onglets.map((o) => (
          <button
            key={o}
            id={`etabli-onglet-${o}`}
            type="button"
            role="tab"
            aria-selected={etat.onglet === o}
            aria-controls="etabli-panneau"
            tabIndex={etat.onglet === o ? 0 : -1}
            onClick={() => agir({ type: "onglet", onglet: o })}
            className={cn("min-h-11.5 min-w-11 cursor-pointer px-0.5 text-[clamp(0.875rem,4.2vw,1.0625rem)] leading-[1.1] font-extrabold tracking-[-0.02em] [font-stretch:80%] max-[339px]:px-0 max-[339px]:[font-stretch:70%] text-foreground/66 decoration-3 underline-offset-[7px] hover:text-foreground/85 focus-visible:-outline-offset-3 focus-visible:shadow-none aria-selected:text-foreground max-lg:aria-selected:underline sm:px-2 sm:text-[1.3125rem] lg:min-h-[clamp(2.75rem,5.8cqh,3.25rem)] lg:px-0 lg:text-[clamp(1.875rem,2.78vw,2.5rem)] lg:tracking-[-0.04em] lg:[font-stretch:84%] lg:focus-visible:outline-offset-0", serre && "max-sm:[font-stretch:70%]")}
          >
            {t(o === "taille" && produit.tailles.length === 0 ? "combien" : o)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Ce qui est posé sur la face, du plus bas au plus haut : le seul moyen de choisir un calque au clavier. */
function Calques({ nomDe }: { nomDe: (c: CalqueAtelier) => string }) {
  const t = useTranslations("etabli");
  const { etat, agir, alerteDe } = useEtabli();
  const calques = etat.dessin.faces[etat.face];
  if (calques.length === 0 || !regleUnCalque(etat)) return null;
  return (
    <div role="group" aria-label={t("calques.label")} className={cn("relative flex shrink-0 gap-1.5 overflow-x-auto px-3 pt-1 [scrollbar-width:none] max-lg:order-2 court:hidden sm:px-5 lg:-mx-1 lg:mb-1 lg:px-1 lg:py-1", calques.length < 2 && "max-lg:hidden")}>
      {calques.map((c) => {
        const alerte = alerteDe(c);
        const mal = alerte && !alerte.douce;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === etat.choisi}
            aria-label={mal ? t("calques.aRevoir", { nom: nomDe(c) }) : undefined}
            onClick={() => agir({ type: "choisir", id: c.id })}
            className={cn("max-w-50 min-h-11 shrink-0 cursor-pointer truncate rounded-full px-3.5 text-[0.9375rem] font-[650]", mal ? "bg-jaune aria-pressed:shadow-[inset_0_0_0_3px_var(--foreground)]" : "not-aria-pressed:hover:bg-foreground/6 aria-pressed:bg-foreground aria-pressed:text-white")}
          >
            {nomDe(c)}
          </button>
        );
      })}
      {calques.length > 1 && calqueChoisi(etat) && (
        <button type="button" className={cn(lien, "min-h-11 shrink-0 px-2 text-[0.9375rem] whitespace-nowrap xl:hidden")} onClick={() => agir({ type: "avancer" })}>
          {t("gestes.avancer")}
        </button>
      )}
    </div>
  );
}

/**
 * Raccourcis sous l'objet pour le calque choisi. Sur un petit téléphone, l'objet est si bas que la barre cacherait le
 * texte : elle se coupe en deux colonnes, de chaque côté.
 */
function Bulle() {
  const t = useTranslations("etabli.gestes");
  const polices = useTranslations("etabli.polices");
  const { etat, agir } = useEtabli();
  const c = calqueChoisi(etat);
  if (!c || !regleUnCalque(etat)) return null;
  const taille = (pas: number) => agir({ type: "modifier", valeurs: { taille: Math.min(120, Math.max(5, c.taille + pas)) } });
  const police = (pas: number) => c.type === "texte" && agir({ type: "modifier", valeurs: { police: CLES_POLICES[(CLES_POLICES.indexOf(c.police) + pas + CLES_POLICES.length) % CLES_POLICES.length] } });
  const B = "min-h-11.5 min-w-11 cursor-pointer rounded-full px-2.5 text-base font-[650] whitespace-nowrap focus-visible:-outline-offset-4 focus-visible:outline-white focus-visible:shadow-none hover:bg-white/14";
  const colonne = "contents max-lg:bas:pointer-events-auto max-lg:bas:flex max-lg:bas:flex-col max-lg:bas:rounded-[24px] max-lg:bas:bg-foreground";
  return (
    <div className="absolute -bottom-0 left-1/2 z-6 flex -translate-x-1/2 items-center rounded-[28px] bg-foreground px-2 py-1 text-white max-lg:bas:pointer-events-none max-lg:bas:w-full max-lg:bas:-bottom-4.5 max-lg:bas:items-end max-lg:bas:justify-between max-lg:bas:bg-transparent max-lg:bas:py-0 court:hidden sm:max-lg:landscape:hidden">
      {c.type === "texte" && (
        <span className="hidden items-center lg:flex">
          <button type="button" className={B} aria-label={t("policePrecedente")} onClick={() => police(-1)}>
            ‹
          </button>
          <span className="min-w-24 text-center font-[650]">{polices(c.police)}</span>
          <button type="button" className={B} aria-label={t("policeSuivante")} onClick={() => police(1)}>
            ›
          </button>
        </span>
      )}
      <span className={colonne}>
        <button type="button" className={B} aria-label={t("plusPetit")} onClick={() => taille(-4)}>
          −
        </button>
        <button type="button" className={B} aria-label={t("plusGrand")} onClick={() => taille(4)}>
          +
        </button>
      </span>
      <span className={colonne}>
        {etat.dessin.faces[etat.face].length < MAX_CALQUES && (
          <button type="button" className={B} onClick={() => agir({ type: "copier" })}>
            {t("copier")}
          </button>
        )}
        {etat.dessin.faces[etat.face].length > 1 && (
          <button type="button" className={cn(B, "hidden xl:block")} onClick={() => agir({ type: "avancer" })}>
            {t("avancer")}
          </button>
        )}
        <button type="button" className={B} onClick={() => agir({ type: "retirer" })}>
          {t("retirer")}
        </button>
      </span>
    </div>
  );
}

function Annuler() {
  const t = useTranslations("etabli.gestes");
  const { etat, agir } = useEtabli();
  if (etat.passe.length === 0) return null;
  return (
    <button type="button" aria-label={t("annulerLong")} onClick={() => agir({ type: "annuler" })} className="flex min-h-11.5 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full font-[650] hover:bg-foreground/8 max-lg:absolute max-lg:top-1 max-lg:right-3 max-lg:z-7 max-lg:bas:-top-1 lg:px-3">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 5 3 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" />
      </svg>
      <span className="max-lg:hidden">{t("annuler")}</span>
    </button>
  );
}

/** Le nom de l'objet en cours, titre de la page, puis devant ou dos, imprimé ou brodé. */
function Reglages({ children }: { children?: ReactNode }) {
  const t = useTranslations("etabli");
  const { etat, ctx, agir, produit } = useEtabli();
  const { impression, broderie } = produit.techniques;
  const deux = facesDe(produit).length > 1;
  // Deux mots sans rien à toucher n'ont pas besoin de la hauteur d'un bouton.
  const seul = cn("flex items-center text-[0.9375rem] font-[650] max-lg:px-1 court:hidden lg:min-h-11.5 lg:text-base", (deux || (impression && broderie)) && "min-h-11.5");
  const bascule = "contents court:hidden";
  return (
    // Téléphone couché : posé par-dessus la scène, de part et d'autre de l'objet. Sur ordinateur, ce calque la couvre :
    // le nom se pose en haut du panneau blanc, les réglages en bas à gauche.
    <div className="relative z-6 flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3.5 max-lg:-mt-1.5 court:mt-0 sm:max-lg:landscape:pointer-events-none sm:max-lg:landscape:absolute sm:max-lg:landscape:inset-x-0 sm:max-lg:landscape:top-16 sm:max-lg:landscape:*:pointer-events-auto lg:pointer-events-none lg:absolute lg:inset-0 lg:flex-nowrap lg:items-end lg:justify-start lg:gap-3 lg:px-10 lg:pb-7.5 lg:*:pointer-events-auto">
      <h1
        id="etabli-titre"
        className="line-clamp-2 basis-full px-1 max-lg:pointer-events-none! text-[1.1875rem] leading-[1.05] font-extrabold tracking-[-0.03em] [font-stretch:80%] court:sr-only lg:absolute lg:bottom-[calc(100%-7.75rem)] lg:left-[calc(100%-var(--panneau)+2.5rem)] lg:w-[calc(var(--panneau)-4.75rem)] lg:px-0 lg:text-[1.625rem] lg:leading-none"
      >
        {produit.nom}
      </h1>
      {deux ? (
        <span className={bascule}>
          <Bascule nom={t("faces.label")} valeur={etat.face} onChange={(face) => agir({ type: "face", face })} choix={[["devant", t("faces.devant")], ["dos", t("faces.dos")]]} />
        </span>
      ) : (
        <p className={seul}>
          <span className="lg:hidden">{t("faces.uneCourt")}</span>
          <span className="max-lg:hidden">{t("faces.une")}</span>
        </p>
      )}
      {impression && broderie ? (
        <span className={bascule}>
          <Bascule nom={t("technique.label")} valeur={estBrode(etat, ctx) ? "1" : "0"} onChange={(v) => agir({ type: "broder", brode: v === "1" })} choix={[["0", t("technique.impression")], ["1", t("technique.broderie")]]} />
        </span>
      ) : (
        <p className={seul}>{t(`technique.${impression ? "impression" : broderie ? "broderie" : "tressage"}`)}</p>
      )}
      {children}
    </div>
  );
}

/** Prix en direct, date et action suivante : toujours à l'écran. */
function Suite() {
  const t = useTranslations("etabli");
  const locale = useLocale();
  const router = useRouter();
  const { setOpen } = useCartUI();
  const { etat, ctx, agir, produit, taille, currency, creation, devis, calcul, livreLe, moteur, cle, remplace, soucis: tousLesSoucis, zone } = useEtabli();
  const [occupe, start] = useTransition();
  const [erreur, setErreur] = useState("");
  const upload = useTranslations("customizer.upload");
  /** Prix que le serveur vient de donner pour cette création, quand la page affichait un ancien prix. */
  const [duServeur, setDuServeur] = useState<{ cle: string; cents: number } | null>(null);
  const fabriques = useRef<{ cle: string; fichiers: Fichiers } | null>(null);

  const signature = JSON.stringify([produit.id, taille, creation]);
  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const n = etat.quantite;
  const unitaire = duServeur?.cle === signature ? duServeur.cents : devis.unitaireCents;
  const plus = unitaire - produit.priceCents;
  const { quoi, faces } = decrireSupplement(creation);
  const relire = etat.mode === "relire";
  const soucis = relire ? tousLesSoucis() : [];
  const fil = !relire ? devis.fil[etat.face] : undefined;
  const epuise = quantiteMax(etat, ctx) === 0;

  const detail =
    n > 1
      ? t("prix.detailNombre", { n, prix: prix(unitaire) })
      : plus > 0
        ? t("prix.detailPlus", {
            nom: produit.nom,
            prix: prix(produit.priceCents),
            quoi,
            faces,
            plus: prix(plus),
          })
        : t("prix.detail", { nom: produit.nom, prix: prix(produit.priceCents) });

  const mettre = () =>
    start(async () => {
      setErreur("");
      const brodes = [creation.devant, creation.dos].flatMap((f) => (f.broderie ? f.calques.flatMap((c) => (c.type === "texte" ? [c.police] : [])) : []));
      if (!moteur || !glyphesPrets(brodes)) return setErreur(t("erreurs.apercu"));
      const prixVu = duServeur?.cle === signature ? duServeur.cents : calculer(produit, creation, taille).unitaireCents;
      if (fabriques.current?.cle !== signature) {
        const fait = await fabriquer(moteur, produit, creation, taille);
        if (!fait.ok) return setErreur(fait.erreur ? upload(fait.erreur) : t("erreurs.apercu"));
        fabriques.current = { cle: signature, fichiers: fait.fichiers };
      }
      const variantId = caseDe(etat, ctx)?.id;
      let reponse;
      try {
        reponse = await ajouterCreation({ productId: produit.id, ...(variantId && { variantId }), quantity: n, creation, prixVu, ...(remplace && { remplace }), fichiers: fabriques.current.fichiers });
      } catch {
        return setErreur(upload("network"));
      }
      if (reponse.prixCents !== undefined) {
        setDuServeur({ cle: signature, cents: reponse.prixCents });
        router.refresh();
      }
      // Après une attente, React ne rattache plus la mise à jour à la transition : il faut le redire.
      if (reponse.error) return start(() => setErreur(reponse.error!));
      effacer(cle);
      start(() => setOpen(true));
    });

  const attend = enAttente(etat, ctx);
  const pret = garnie(etat, ctx);
  const suivant = !pret && !attend ? "vide" : etat.dessin.perdu ? "face" : !pret ? "texte" : epuise ? "epuise" : produit.tailles.length > 0 && !taille ? "taille" : "relire";
  const bloque = soucis.some((s) => s.alerte.bloquante);
  const grand = "min-h-13 px-4 text-[1.0625rem] lg:min-h-13.5";
  const plein = "disabled:border-[#d9d6df] disabled:bg-[#d9d6df] disabled:text-[#5d5866] aria-disabled:border-[#d9d6df] aria-disabled:bg-[#d9d6df] aria-disabled:text-[#5d5866]";
  const telQuel = (principal: boolean) => (
    // Pendant l'envoi, `aria-disabled` plutôt que `disabled` : le bouton garde le focus, et le tiroir le lui rend en se fermant.
    <button type="button" className={bouton(principal, cn(grand, principal && "flex-1", plein))} disabled={calcul || epuise || bloque} aria-disabled={occupe || undefined} onClick={occupe ? undefined : mettre}>
      {occupe ? (
        <>
          <Loader2 className="mr-2 size-5 animate-spin" aria-hidden />
          {t("suite.envoi")}
        </>
      ) : epuise ? (
        t("suite.epuise")
      ) : (
        <>
          <span className="sm:hidden">{t(principal ? "suite.mettreCourt" : "suite.telQuelCourt")}</span>
          <span className="max-sm:hidden">{t(principal ? "suite.mettre" : "suite.telQuel")}</span>
        </>
      )}
    </button>
  );
  const date = livreLe && formatDate(livreLe, locale, "weekday");

  return (
    <div className="order-3 shrink-0 bg-white px-5 sm:max-lg:landscape:sticky sm:max-lg:landscape:bottom-0 sm:max-lg:landscape:z-8 pt-1.5 pb-4 sm:px-8 max-lg:bas:pb-3 court:pb-2.5 lg:p-0 lg:pt-3">
      {erreur && relire && (
        <div role="alert" className="mb-3">
          <Avis titre={t("erreurs.titre")}>{erreur}</Avis>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 lg:flex-col lg:items-stretch">
        <p className={cn("basis-full text-sm leading-[1.3] max-lg:bas:hidden lg:order-2 lg:text-[0.9375rem]", (relire || (n === 1 && plus <= 0)) && "max-lg:hidden")}>
          {detail}
          {fil && fil.cm2 > 0 && (
            <span className="block max-lg:hidden">{t("prix.detailFil", { cm2: Math.round(fil.cm2), n: fil.couleurs })}</span>
          )}
        </p>
        {date && zone && (
          <p className={cn("basis-full text-sm leading-[1.3] font-[650] court:hidden sm:max-lg:landscape:hidden lg:order-3 lg:mt-1 lg:text-[0.9375rem]", relire && "max-lg:hidden")}>
            <span className="lg:hidden">{t("prix.jourCourt", { date, zone })}</span>
            <span className="max-lg:hidden">{t("prix.jour", { date, zone })}</span>
          </p>
        )}
        <p aria-live="polite" aria-busy={calcul} className={cn("mt-2 text-[1.4375rem] leading-[1.05] font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums lg:order-1 lg:mt-0 lg:mb-1 lg:text-[1.875rem]", calcul && "opacity-55")}>
          {prix(unitaire * n)}
          {calcul && <span className="sr-only"> {t("prix.calcul")}</span>}
        </p>
        <div className={cn("mt-1.5 flex gap-2.5 lg:order-4 lg:mt-3.5 lg:flex-none", relire ? "flex-[1_0_auto]" : "flex-[1_1_9.75rem]")}>
          {!relire ? (
            <button type="button" className={bouton(true, cn(grand, "flex-1 leading-[1.15] whitespace-normal max-[374px]:px-2.5 max-[374px]:text-[0.9375rem]", plein))} disabled={suivant === "vide" || suivant === "epuise"} onClick={() => agir({ type: "suite" })}>
              {t(`suite.${suivant}`)}
            </button>
          ) : soucis.length > 0 ? (
            <>
              {telQuel(false)}
              <button type="button" className={bouton(true, cn(grand, "flex-1"))} disabled={occupe} onClick={() => agir({ type: "corriger", face: soucis[0].face, id: soucis[0].id })}>
                {t("relire.corriger")}
              </button>
            </>
          ) : (
            <>
              <button type="button" className={bouton(false, grand)} disabled={occupe} onClick={() => agir({ type: "mode", mode: "modifier" })}>
                {t("suite.modifier")}
              </button>
              {telQuel(true)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** L'établi : la scène en couleur d'un côté, le réglage en cours et le prix de l'autre. */
export function Etabli() {
  const t = useTranslations("etabli");
  const { etat, ctx, produit, soucis: tousLesSoucis } = useEtabli();
  const section = useHauteur();
  const panneau = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const nomDe = useNomDe();
  const relire = etat.mode === "relire";
  const { onglet, choisi } = etat;
  const enCouleur = onglet !== "idees" && regleUnCalque(etat);

  // Changer d'écran ou d'onglet repart du haut du panneau ; changer de calque aussi, pour voir son champ. Pas dans les
  // idées : on en essaie plusieurs d'affilée.
  const ecran = `${etat.mode} ${onglet} ${enCouleur ? choisi : ""}`;
  useEffect(() => {
    if (panneau.current) panneau.current.scrollTop = 0;
  }, [ecran]);
  // Un texte qu'on vient d'ajouter attend qu'on l'écrive.
  const calque = calqueChoisi(etat);
  const exemple = onglet === "texte" && calque?.type === "texte" && calque.exemple === true;
  useEffect(() => {
    if (exemple && !relire) champ.current?.focus({ preventScroll: true });
  }, [exemple, choisi, relire]);
  // Passer à la relecture, ou en revenir, retire le bouton touché : le panneau reprend le focus.
  const mode = useRef(etat.mode);
  useEffect(() => {
    if (mode.current !== etat.mode) panneau.current?.focus({ preventScroll: true });
    mode.current = etat.mode;
  }, [etat.mode]);

  const jaune = couleurDe(etat, ctx) === "rose" && !etat.dessin.tressage;
  return (
    <section
      ref={section}
      id="etabli"
      data-entete={jaune ? "jaune" : "rose"}
      aria-labelledby="etabli-titre"
      className={cn(
        "relative -mt-16 h-[calc(var(--fenetre,100dvh)-var(--decalage,2rem))] min-h-80 overflow-clip [container:etabli/size] sm:max-lg:landscape:min-h-136 lg:-mt-21 lg:min-h-136",
        jaune ? "bg-jaune" : "bg-rose",
      )}
      style={{ "--max": "28rem", "--panneau": "clamp(25rem, 33.34vw, 30rem)" } as React.CSSProperties}
    >
      <div className="relative mx-auto flex h-full w-full max-w-360 flex-col pt-16 lg:block lg:p-0">
        {/* À la relecture, l'objet est nommé dans le récapitulatif. */}
        {relire && (
          <h1 id="etabli-titre" className="sr-only">
            {produit.nom}
          </h1>
        )}
        {!relire && <Reglages><span className="contents max-lg:hidden"><Annuler /></span></Reglages>}
        <div
          className={cn(
            "relative shrink-0 lg:absolute lg:top-24 lg:right-(--panneau) lg:h-auto sm:max-lg:landscape:[--max:15rem] lg:[--max:38.75rem] min-[1700px]:lg:[--max:47.5rem]",
            relire
              ? "h-[clamp(11.9rem,40cqh,24.9rem)] px-5 sm:max-lg:landscape:h-47.5 lg:bottom-7.5 lg:left-10 lg:px-0"
              : // Tout ce que le panneau peut céder en gardant son premier champ entier, sans dépasser l'objet en largeur.
                "h-[min(92cqw,46cqh,max(118cqh-33rem,60cqh-10rem))] px-4 pt-1 pb-3 court:h-[clamp(6.5rem,calc(100cqh-17rem),14rem)] court:pb-2 tres-court:h-[clamp(6.5rem,calc(100cqh-14.75rem),14rem)] sm:max-lg:landscape:h-[clamp(7.5rem,calc(100dvh-13.5rem),15rem)] sm:max-lg:landscape:pb-2 lg:bottom-28.5 lg:left-[clamp(10rem,13.9vw,12.5rem)] lg:p-0",
          )}
        >
          {relire ? (
            <SceneRelue />
          ) : (
            <Scene nomDe={nomDe}>
              <span className="contents lg:hidden"><Annuler /></span>
              <Bulle />
            </Scene>
          )}
        </div>
        {!relire && <Onglets />}
        {/* Le blanc va jusqu'au bord droit d'un très grand écran ; ce qu'il contient reste dans le cadre. */}
        <div
          className={cn(
            "relative flex min-h-0 flex-1 flex-col bg-white lg:absolute lg:inset-y-0 lg:right-[min(0px,calc((90rem-100vw)/2))] lg:w-[calc(var(--panneau)+max(0px,calc((100vw-90rem)/2)))] lg:rounded-l-[44px] lg:pr-[calc(2.25rem+max(0px,calc((100vw-90rem)/2)))] lg:pb-6.5 lg:pl-10",
            relire ? "rounded-t-[30px] lg:pt-23" : "lg:pt-34",
          )}
        >
          {!relire && <Calques nomDe={nomDe} />}
          <div
            ref={panneau}
            id="etabli-panneau"
            tabIndex={-1}
            {...(relire ? { role: "region", "aria-label": t("relire.titre") } : { role: "tabpanel", "aria-labelledby": `etabli-onglet-${onglet}` })}
            className="relative min-h-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain [--fondu:1.25rem] [mask-image:linear-gradient(#000_calc(100%-var(--fondu)),#0000)] px-5 pt-2 pb-7 scroll-pb-7 outline-none [scrollbar-width:none] focus-visible:shadow-none focus-visible:outline-none max-lg:order-1 court:[--fondu:.5rem] court:pt-1.5 sm:px-8 lg:-mx-3 lg:px-3 lg:pt-3.5"
          >
            {relire ? <Relecture soucis={tousLesSoucis()} /> : <Panneau champ={champ} />}
          </div>
          <Suite />
        </div>
      </div>
    </section>
  );
}
