"use client";

import { Fragment, useDeferredValue, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DESSINS, FORMES, TRESSAGES, type CleDessin, type CleForme, type CleTressage } from "@/lib/creations/dessins";
import { TOUS_OBJETS, vueDe } from "@/lib/creations/objets";
import { chargerPolices, POLICES, type ClePolice } from "@/lib/creations/polices";
import { limiteTexte, motsPeints, UNIVERS, vignetteUnivers, type CleUnivers, type RoleTexte } from "@/lib/creations/univers";
import {
  calqueChoisi, couleurDe, ideesPour, MAX_PRENOM, peutAjouter, prendUnDessin, produitCourant, quantiteMax, rapportIdee, stockDeTaille, teinte, universPour, zoneDe,
  type CalqueAtelier, type CleIdee, type Remede,
} from "@/lib/etabli/atelier";
import { cleanText, COLORS, graphemes, textLength } from "@/lib/customization";
import { formatPrice } from "@/lib/format";
import { colorsOf } from "@/lib/variants";
import { stockOf } from "@/lib/variant-choice";
import { cn } from "@/lib/utils";
import { Avis, AvisAlerte, Bloc, bouton, CASE, Curseur, Dessin, Encres, Forme, lien, ObjetTeinte, Pastille, Texte, useCm, Vignette } from "./commandes";
import { TITRE } from "./titre";
import { useEtabli } from "./contexte";

const CHAMP = "block h-12 lg:h-13 w-full min-w-0 rounded-full border-2 border-foreground bg-white px-5 text-[1.1875rem] font-semibold placeholder:font-medium placeholder:text-muted-foreground";
type CalquePhoto = Extract<CalqueAtelier, { type: "photo" }>;

/** Bouton qui ouvre le choix d'un fichier : celui de l'onglet, et le remède « Choisir une autre photo ». */
function ChoisirPhoto({ className, children }: { className: string; children: ReactNode }) {
  const { photo } = useEtabli();
  return (
    <label className={cn(className, "relative overflow-hidden has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring", photo.fait && "pointer-events-none opacity-60")}>
      {children}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={photo.fait !== null}
        onChange={(e) => {
          const fichier = e.target.files?.[0];
          e.target.value = "";
          if (fichier) photo.choisir(fichier);
        }}
        className="absolute inset-0 cursor-pointer text-[60px] opacity-0"
      />
    </label>
  );
}

/** Alerte du calque choisi, avec ce qui la corrige. */
function AlerteDuCalque({ calque, className }: { calque: CalqueAtelier; className?: string }) {
  const t = useTranslations("etabli.remedes");
  const { alerteDe, agir } = useEtabli();
  const alerte = alerteDe(calque);
  const remede = (r: Remede, premier: boolean) => {
    const style = premier ? bouton(true, "min-h-11 px-4.5 lg:min-h-12 lg:px-5.5") : cn(lien, "inline-flex items-center");
    const { action } = r;
    if (!action) return <ChoisirPhoto key={r.cle} className={style}>{t(r.cle, r.valeurs)}</ChoisirPhoto>;
    return (
      <button key={r.cle} type="button" className={style} onClick={() => agir(action)}>
        {t(r.cle, r.valeurs)}
      </button>
    );
  };
  return (
    <div aria-live="polite" className={cn(alerte && className)}>
      {alerte && <AvisAlerte alerte={alerte} remede={remede} />}
    </div>
  );
}

/** Taille, rotation et arrondi du calque choisi. */
function Placement({ calque, className = "mt-6" }: { calque: CalqueAtelier; className?: string }) {
  const t = useTranslations("etabli.reglages");
  const { agir, etat, ctx, mesurer } = useEtabli();
  const cm = useCm();
  const { L, H, mesuree } = zoneDe(etat, ctx, etat.face);
  const regler = (cle: string) => (n: number) => agir({ type: "modifier", valeurs: { [cle]: n }, geste: `${cle} ${calque.id}` });
  const fini = () => agir({ type: "finGeste" });
  const taille = () => {
    if (!mesuree || !mesurer) return `${Math.round(calque.taille)} %`;
    // La hauteur des lettres pour un texte, la largeur pour le reste.
    return t("cm", { n: calque.type === "texte" ? cm((mesurer(calque, L, H).corps ?? 0) * 0.7, true) : cm((L * calque.taille) / 100) });
  };
  const angle = Math.round(calque.rotation ?? 0);
  return (
    <div className={className}>
      <Curseur nom={t("taille")} valeur={calque.taille} min={calque.type === "texte" ? 3 : 5} max={calque.type === "texte" ? 90 : 120} lu={taille()} onChange={regler("taille")} onFini={fini} />
      <Curseur nom={t("rotation")} valeur={angle} min={-180} max={180} lu={`${angle}°`} onChange={regler("rotation")} onFini={fini} />
      {calque.type === "texte" && <Curseur nom={t("arrondi")} valeur={calque.arc ?? 0} min={-100} max={100} lu={String(Math.round(calque.arc ?? 0))} onChange={regler("arc")} onFini={fini} />}
    </div>
  );
}

function Couleur({ calque, cle, vide }: { calque: CalqueAtelier; cle: "couleur" | "contour"; vide?: boolean }) {
  const t = useTranslations("etabli");
  const { agir } = useEtabli();
  const valeur = (calque as { couleur?: string; contour?: string })[cle];
  return (
    <Encres
      titre={cle === "contour" ? t("reglages.contour") : t(calque.type === "dessin" ? "dessin.uneCouleur" : "reglages.couleur")}
      valeur={valeur}
      vide={vide}
      onChange={(c, libre) => agir({ type: "modifier", valeurs: { [cle]: c }, geste: libre ? `${cle} ${calque.id}` : undefined })}
      onFini={() => agir({ type: "finGeste" })}
    />
  );
}
const COLONNES = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,12.5rem),1fr))] gap-x-7";

// ---------------------------------------------------------------- Idées

/** Lettres claires : leur vignette prend la couleur d'objet pour laquelle elles sont pensées. */
const FOND_IDEE: Partial<Record<CleIdee, string>> = { orchidee: "bg-[#0e8f5b]", papillon: "bg-[#1f2547]" };

type CalqueUnivers = Extract<CalqueAtelier, { type: "univers" }>;
const ROLES: Record<RoleTexte, "prenom" | "adversaire" | "titreDuDessin" | "sousTitre" | "phrase" | "niveau" | "numero" | "ligne1" | "ligne2"> = {
  prenom: "prenom", adversaire: "adversaire", titre: "titreDuDessin", sousTitre: "sousTitre", phrase: "phrase", niveau: "niveau", numero: "numero", ligne1: "ligne1", ligne2: "ligne2",
};

/** Chaque mot du design choisi, puis sa place sur l'objet. */
function MotsUnivers({ calque }: { calque: CalqueUnivers }) {
  const t = useTranslations("etabli.univers");
  const reste = useTranslations("etabli.texte");
  const { agir, produit } = useEtabli();
  const { textes, derives = [] } = UNIVERS[calque.design];
  const japonais = motsPeints(calque.design, calque.textes).derives[0];
  return (
    <Bloc titre={t("mots")} className="mt-0 rounded-[24px] bg-[#efeafe] px-4 pt-4 pb-2">
      <div className="grid gap-3.5">
        {textes.map(({ role, modele, majuscules }, rang) => {
          // « C'est pour qui ? » écrit déjà ce mot : pas de second champ pour la même chose.
          if (rang === 0 && calque.suit && modele === "@") return null;
          const mot = calque.textes[rang];
          const place = limiteTexte(calque.design, rang, produit.texteMax) - textLength(mot);
          return (
            <label key={rang} className="block text-base font-bold">
              <span className="mb-1.5 block">
                {t(ROLES[role])} {place <= 4 && <span className="font-medium">{reste("reste", { reste: Math.max(0, place) })}</span>}
              </span>
              <input
                type="text"
                autoComplete="off"
                autoCapitalize={majuscules ? "characters" : undefined}
                enterKeyHint="done"
                value={mot}
                onChange={(e) => agir({ type: "ecrireUnivers", rang, texte: e.target.value })}
                onBlur={() => agir({ type: "finGeste" })}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className={CHAMP}
              />
            </label>
          );
        })}
        {derives.length > 0 && cleanText(calque.textes[0]) && <Texte>{japonais ? t("japonais", { mot: japonais }) : t("sansJaponais")}</Texte>}
      </div>
      <Placement calque={calque} className="mt-3" />
    </Bloc>
  );
}

/** Image chargée à l'approche de l'écran : `loading="lazy"` les prendrait toutes d'un coup, le panneau est court. */
function ImageProche({ src }: { src: string }) {
  const cadre = useRef<HTMLSpanElement>(null);
  const [proche, setProche] = useState(false);
  useEffect(() => {
    if (proche || !cadre.current) return;
    const observateur = new IntersectionObserver(([entree]) => entree.isIntersecting && setProche(true), { rootMargin: "120px" });
    observateur.observe(cadre.current);
    return () => observateur.disconnect();
  }, [proche]);
  return (
    <span ref={cadre} aria-hidden className="block size-full overflow-hidden rounded-[14px] bg-foreground/5">
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à sa taille, 6 ko */}
      {proche && <img src={src} alt="" width={176} height={176} className="size-full object-cover" />}
    </span>
  );
}

/** Designs montrés avant qu'on demande les autres. */
const UNIVERS_VISIBLES = 6;

/** Les designs tout faits. Les mots de celui qu'on touche s'ouvrent sous sa rangée, qui ne bouge pas. */
function Univers() {
  const t = useTranslations("etabli.univers");
  const noms = useTranslations("creation.resume.univers");
  const { etat, agir, produit } = useEtabli();
  const [tous, setTous] = useState(false);
  /** Case touchée et sa hauteur à l'écran : fermer les mots d'un design placé plus haut la ferait sauter. */
  const touchee = useRef<{ bouton: HTMLElement; haut: number } | null>(null);
  const calque = calqueChoisi(etat);
  const pris = calque?.type === "univers" ? calque : null;
  const design = pris?.design;
  useLayoutEffect(() => {
    const { bouton: case_, haut } = touchee.current ?? {};
    touchee.current = null;
    const panneau = case_?.closest("[role=tabpanel]");
    if (case_ && panneau && haut !== undefined) panneau.scrollTop += case_.getBoundingClientRect().top - haut;
  }, [design]);

  const cles = universPour(produit);
  // Un design peut ne plus être proposé (couleur épuisée) et rester posé : ses mots se règlent toujours.
  if (design && !cles.includes(design)) cles.unshift(design);
  if (cles.length === 0) return null;
  const visibles = tous || (design && cles.indexOf(design) >= UNIVERS_VISIBLES) ? cles : cles.slice(0, UNIVERS_VISIBLES);
  const choisir = (cle: CleUnivers, bouton: HTMLElement) => {
    if (cle === design) return;
    touchee.current = { bouton, haut: bouton.getBoundingClientRect().top };
    agir({ type: "univers", design: cle });
  };
  return (
    <Bloc titre={t("titre")} className="mt-3.5 lg:mt-5.5">
      <ul className="grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(min(6.25rem,30%),1fr))] gap-1.5">
        {visibles.map((cle) => (
          <Fragment key={cle}>
            <li>
              <button type="button" aria-label={noms(cle)} title={noms(cle)} aria-pressed={cle === design} onClick={(e) => choisir(cle, e.currentTarget)} className={cn(CASE, "aspect-square w-full")}>
                <ImageProche src={vignetteUnivers(cle)} />
              </button>
            </li>
            {pris && cle === design && (
              <li className="col-span-full my-1">
                <MotsUnivers calque={pris} />
              </li>
            )}
          </Fragment>
        ))}
      </ul>
      {visibles.length < cles.length && (
        <button type="button" className={bouton(false, "mt-3")} onClick={() => setTous(true)}>
          {t("tous", { n: cles.length })}
        </button>
      )}
    </Bloc>
  );
}

function Idees() {
  const t = useTranslations("etabli");
  const { etat, agir, produit, ctx } = useEtabli();
  const prenom = useDeferredValue(cleanText(etat.dessin.prenom) || ctx.prenom);
  const { L, H } = zoneDe(etat, ctx, etat.face);
  const rapportIdees = rapportIdee(H / L);
  const choisi = calqueChoisi(etat);
  return (
    <>
      {produit.texteMax > 0 && (
        <label className="block text-base font-bold">
          <span className="mb-1.5 block lg:mb-2">{t("idees.pourQui")}</span>
          <input
            type="text"
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={MAX_PRENOM}
            placeholder={t("idees.champ")}
            value={etat.dessin.prenom}
            onChange={(e) => agir({ type: "prenom", prenom: e.target.value })}
            onBlur={() => agir({ type: "finGeste" })}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className={CHAMP}
          />
        </label>
      )}
      {choisi?.type === "univers" && <AlerteDuCalque calque={choisi} className="mt-4.5" />}
      <Univers />
      <Texte className="mt-5.5">{t("idees.lead")}</Texte>
      <ul className="mt-4.5 grid grid-cols-[repeat(auto-fill,minmax(7.875rem,1fr))] gap-1.5">
        {ideesPour(produit).map((cle) => (
          <li key={cle} className="contents">
            <button type="button" aria-label={t(`idees.${cle}`)} title={t(`idees.${cle}`)} onClick={() => agir({ type: "idee", idee: cle })} className={cn(CASE, "aspect-square", FOND_IDEE[cle])}>
              <Vignette cle={`${cle} ${prenom} ${rapportIdees}`} peindre={(m, toile, densite) => m.peindreSeule(toile, { creation: cle, nom: prenom, rapport: rapportIdees }, { largeur: 108, densite })} className="size-27" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// ---------------------------------------------------------------- Texte

const CLES_POLICES = Object.keys(POLICES) as ClePolice[];

/** Le texte du client dans chaque écriture. Les polices ne sont téléchargées qu'ici. */
function Polices({ calque }: { calque: Extract<CalqueAtelier, { type: "texte" }> }) {
  const t = useTranslations("etabli");
  const { agir } = useEtabli();
  const texte = useDeferredValue(graphemes(cleanText(calque.texte)).slice(0, 10).join(""));
  const [arrivees, setArrivees] = useState<ReadonlySet<ClePolice>>(new Set());
  const liste = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let parti = false;
    for (const cle of CLES_POLICES)
      chargerPolices([cle], "A").then(
        () => !parti && setArrivees((a) => new Set([...a, cle])),
        () => {},
      );
    return () => {
      parti = true;
    };
  }, []);
  // Un mot trop large pour sa case est réduit jusqu'à y tenir.
  useEffect(() => {
    for (const mot of liste.current?.querySelectorAll<HTMLElement>("button > span") ?? []) {
      mot.style.fontSize = "";
      const place = mot.parentElement!.clientWidth - 12;
      if (mot.offsetWidth > place) mot.style.fontSize = `${Math.max(9, (parseFloat(getComputedStyle(mot).fontSize) * place) / mot.offsetWidth)}px`;
    }
  }, [texte, arrivees]);
  return (
    <Bloc titre={t("texte.police")}>
      <div ref={liste} className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-0.5">
        {CLES_POLICES.map((cle) => {
          const { famille, graisse } = POLICES[cle];
          return (
            <button
              key={cle}
              type="button"
              aria-pressed={calque.police === cle}
              // Le bouton montre le texte du client : son nom le contient aussi (WCAG 2.5.3).
              aria-label={[t(`polices.${cle}`), texte].filter(Boolean).join(", ")}
              title={t(`polices.${cle}`)}
              onClick={() => agir({ type: "modifier", valeurs: { police: cle } })}
              className="grid h-11.5 min-w-0 cursor-pointer place-items-center overflow-hidden rounded-[14px] px-1.5 text-lg whitespace-nowrap not-aria-pressed:hover:bg-foreground/5 aria-pressed:bg-foreground aria-pressed:text-white"
            >
              <span className={cn("leading-none", cle === "pixel" && "text-[0.6875rem]", (cle === "disco" || cle === "cyber" || cle === "western") && "text-[0.9375rem]", cle === "enseigne" && "font-sans [font-stretch:75%]")} style={{ fontWeight: graisse, ...(cle !== "enseigne" && { fontFamily: `"${famille}", sans-serif` }) }}>
                {texte || t(`polices.${cle}`)}
              </span>
            </button>
          );
        })}
      </div>
    </Bloc>
  );
}

function TexteOnglet({ champ }: { champ: React.RefObject<HTMLInputElement | null> }) {
  const t = useTranslations("etabli.texte");
  const { etat, agir, produit, ctx } = useEtabli();
  const calque = calqueChoisi(etat);
  const plein = !peutAjouter(etat, "texte");
  const ajouter = (principal: boolean) => (
    <button type="button" className={bouton(principal, "disabled:opacity-50 lg:min-h-13")} disabled={plein} onClick={() => agir({ type: "ajouterTexte" })}>
      {t("ajouter")}
    </button>
  );
  if (calque?.type !== "texte")
    return (
      <>
        <Texte className="mb-3.5">{t("lead")}</Texte>
        {ajouter(true)}
      </>
    );
  const reste = produit.texteMax - (calque.exemple ? 0 : textLength(calque.texte));
  return (
    <>
      <div className="flex flex-wrap items-end gap-2.5 lg:gap-3.5">
        <label className="min-w-50 flex-1 text-base font-bold">
          <span className="mb-2 block">
            {t("champ")} {reste <= 8 && <span className="font-medium">{t("reste", { reste: Math.max(0, reste) })}</span>}
          </span>
          <input
            ref={champ}
            type="text"
            autoComplete="off"
            enterKeyHint="done"
            placeholder={ctx.exemple}
            value={calque.exemple ? "" : calque.texte}
            onChange={(e) => agir({ type: "ecrire", texte: e.target.value })}
            onBlur={() => agir({ type: "finEcriture" })}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className={CHAMP}
          />
        </label>
        <AlerteDuCalque calque={calque} className="basis-full lg:hidden" />
        {ajouter(false)}
      </div>
      <AlerteDuCalque calque={calque} className="mt-4.5 hidden lg:block" />
      <div className={COLONNES}>
        <Couleur calque={calque} cle="couleur" />
        <Couleur calque={calque} cle="contour" vide />
      </div>
      <Polices calque={calque} />
      <Placement calque={calque} />
    </>
  );
}

// ---------------------------------------------------------------- Photo, dessins, formes, tressage

const DECOUPES = ["cercle", "coeur", "fleur", "arche", "carre", "etoile", "badge"] as const satisfies readonly CleForme[];

/** Photo de forme carrée, coupée comme sur l'objet : au milieu, sans la déformer. */
function PhotoDecoupee({ photo, forme }: { photo: CalquePhoto; forme: CleForme }) {
  const id = useId();
  const entiere = photo.entiere?.source ?? photo.source;
  return (
    <svg viewBox="-6 -6 112 112" aria-hidden className="size-18.5">
      <clipPath id={id}>
        <path d={FORMES[forme]} />
      </clipPath>
      <image href={`/uploads/${entiere}`} width="100" height="100" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
    </svg>
  );
}

function Photo() {
  const t = useTranslations("etabli.photo");
  const erreurs = useTranslations("customizer.upload");
  const formes = useTranslations("creation.formes");
  const { etat, agir, photo } = useEtabli();
  const calque = calqueChoisi(etat);
  const { fait, erreur } = photo;
  const pris = calque?.type === "photo" ? calque : null;
  return (
    <>
      <div role="status" className={cn(fait && "mb-4 flex items-center gap-2 font-semibold")}>
        {fait && (
          <>
            <Loader2 className="size-5 animate-spin" aria-hidden />
            {t(fait)}
          </>
        )}
      </div>
      {erreur && (
        <p role="alert" className="mb-4 rounded-[24px] bg-jaune px-4.5 py-3.5 font-semibold">
          {erreur === "detourage" ? t("detourageEchec") : erreurs(erreur)}
        </p>
      )}
      {pris && <AlerteDuCalque calque={pris} className="mb-4 lg:hidden" />}
      <div className="flex flex-wrap items-center gap-3.5">
        <ChoisirPhoto className={bouton(!pris)}>{t(pris ? "changer" : "choisir")}</ChoisirPhoto>
        {!pris && <Texte>{t("lead")}</Texte>}
      </div>
      {pris && (
        <>
          <AlerteDuCalque calque={pris} className="mt-4.5 hidden lg:block" />
          <Bloc titre={t("decoupe")}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(4.875rem,1fr))] gap-1.5">
              {DECOUPES.map((f) => (
                <button key={f} type="button" aria-label={formes(f)} title={formes(f)} aria-pressed={pris.decoupe === f} onClick={() => agir({ type: "decouper", decoupe: f })} className={cn(CASE, "min-h-21")}>
                  <PhotoDecoupee photo={pris} forme={f} />
                </button>
              ))}
              <button type="button" aria-pressed={pris.decoupe === "libre"} disabled={fait !== null} onClick={() => pris.decoupe !== "libre" && photo.detourer(pris)} className={cn(CASE, "min-h-21 disabled:opacity-50")}>
                {t("sansFond")}
              </button>
            </div>
          </Bloc>
          {pris.decoupe !== "libre" && <Couleur calque={pris} cle="contour" vide />}
          <Placement calque={pris} />
        </>
      )}
    </>
  );
}

const CLES_DESSINS = Object.keys(DESSINS) as CleDessin[];
const CLES_FORMES = Object.keys(FORMES) as CleForme[];

function Motifs({ genre }: { genre: "dessin" | "forme" }) {
  const t = useTranslations("etabli.dessin");
  const formes = useTranslations("creation.formes");
  const dessins = useTranslations("creation.dessins");
  const { etat, agir } = useEtabli();
  const calque = calqueChoisi(etat);
  const pris = calque?.type === genre ? calque : null;
  const plein = !peutAjouter(etat, genre);
  return (
    <>
      <Bloc titre={t(pris ? "autre" : "choisir")} className="mt-0">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(4.875rem,1fr))] gap-1.5">
          {genre === "dessin"
            ? CLES_DESSINS.map((c) => (
                <button key={c} type="button" disabled={plein} aria-label={dessins(c)} title={dessins(c)} aria-pressed={pris?.type === "dessin" && pris.dessin === c} onClick={() => agir({ type: "ajouterDessin", dessin: c })} className={cn(CASE, "min-h-21")}>
                  <Dessin dessin={c} />
                </button>
              ))
            : CLES_FORMES.map((c) => (
                <button key={c} type="button" disabled={plein} aria-label={formes(c)} title={formes(c)} aria-pressed={pris?.type === "forme" && pris.forme === c} onClick={() => agir({ type: "ajouterForme", forme: c })} className={cn(CASE, "min-h-21")}>
                  <Forme forme={c} />
                </button>
              ))}
        </div>
      </Bloc>
      {pris && (
        <>
          <div className={COLONNES}>
            <Couleur calque={pris} cle="couleur" vide={genre === "dessin"} />
            {genre === "forme" && <Couleur calque={pris} cle="contour" vide />}
          </div>
          <Placement calque={pris} />
        </>
      )}
    </>
  );
}

const CLES_TRESSAGES = Object.keys(TRESSAGES) as CleTressage[];

function Tressage() {
  const t = useTranslations("etabli.tressage");
  const { etat, agir } = useEtabli();
  const { tressage } = etat.dessin;
  const forme = cn(CASE, "min-h-32 flex-col justify-end gap-2 px-1 py-2");
  return (
    <>
      <Texte>{t("lead")}</Texte>
      <div className="mt-4.5 grid grid-cols-[repeat(auto-fill,minmax(7.625rem,1fr))] gap-1.5">
        <button type="button" aria-pressed={tressage === null} onClick={() => agir({ type: "tressage", tressage: null })} className={forme}>
          {t("sans")}
        </button>
        {CLES_TRESSAGES.map((cle) => (
          <button key={cle} type="button" aria-pressed={tressage === cle} onClick={() => agir({ type: "tressage", tressage: cle })} className={forme}>
            <Vignette cle={cle} peindre={(m, toile, densite) => m.peindre(toile, { objet: "coussin", creation: { calques: [], tressage: cle } }, { largeur: 100, densite })} className="w-25" style={{ aspectRatio: "664/637" }} />
            {t(cle)}
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Objet

function Objet() {
  const t = useTranslations("etabli.objet");
  const couleurs = useTranslations("customizer.colors");
  const { etat, agir, ctx, produit } = useEtabli();
  const actuelle = couleurDe(etat, ctx);
  const suivie = colorsOf(produit.cases).length > 0;
  return (
    <>
      {ctx.produits.length > 1 && (
        <Bloc titre={t("titre")} className="mt-0">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7.625rem,1fr))] gap-1.5">
            {ctx.produits.map((p) => {
              const [l, h] = vueDe(p.objet).dimensions;
              return (
                <button key={p.id} type="button" aria-pressed={p.id === produit.id} onClick={() => agir({ type: "objet", produitId: p.id })} className={cn(CASE, "min-h-32 flex-col justify-end gap-2 px-1 py-2")}>
                  <span className="block" style={{ width: Math.min(p.objet === "portecles" || p.objet === "cleUsb" ? 110 : 92, (86 * l) / h) }}>
                    <ObjetTeinte objet={p.objet} couleur={teinte(couleurDe(etat, ctx, p))} />
                  </span>
                  <span className="max-w-full text-center [overflow-wrap:anywhere]">{p.nom}</span>
                </button>
              );
            })}
          </div>
        </Bloc>
      )}
      {produit.couleurs.length > 1 && !TOUS_OBJETS[produit.objet].fixe && (
        <Bloc titre={t("couleur")} className={ctx.produits.length > 1 ? undefined : "mt-0"}>
          <div className="-ml-1 flex flex-wrap gap-1">
            {produit.couleurs.map((c) => {
              const epuisee = suivie && stockOf(produit.cases, { size: "", color: c }) === 0;
              return <Pastille key={c} couleur={COLORS[c]} nom={epuisee ? t("epuisee", { couleur: couleurs(c) }) : couleurs(c)} choisie={c === actuelle} epuisee={epuisee} onClick={() => agir({ type: "couleur", couleur: c })} />;
            })}
          </div>
        </Bloc>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Taille et nombre

/** Largeur et longueur à plat, en centimètres : tailles universelles du T-shirt. */
const A_PLAT: Record<string, readonly [number, number]> = { S: [46, 71], M: [51, 74], L: [56, 76], XL: [61, 79], XXL: [66, 81], XXXL: [71, 84] };
/** Les lettres s'élargissent avec la taille. */
const LARGEURS: Record<string, string> = { XS: "68%", S: "68%", M: "80%", L: "90%" };
const gras = (mots: ReactNode) => <b className="font-extrabold">{mots}</b>;
const grand = (mots: ReactNode) => <b className="text-[1.4375rem] font-extrabold tracking-[-0.03em]">{mots}</b>;

function Taille() {
  const t = useTranslations("etabli.taille");
  const { etat, agir, ctx, produit, taille, groupe } = useEtabli();
  const cm = useCm();
  const { L, H, mesuree } = zoneDe(etat, ctx, etat.face);
  const plat = produit.objet === "tshirt" && mesuree ? A_PLAT[taille || "M"] : undefined;
  const max = quantiteMax(etat, ctx);
  const sizes = produit.tailles;
  const pas = "size-12.5 cursor-pointer text-2xl font-[650] disabled:cursor-default disabled:opacity-35";
  return (
    <>
      {etat.manque && (
        <div role="alert" className="mb-4">
          <Avis titre={t("manque")}>{t("manqueTexte")}</Avis>
        </div>
      )}
      {sizes.length > 0 && (
        <div role="group" aria-label={t("label")} className="flex flex-wrap gap-x-2 gap-y-1.5">
          {sizes.map((s) => {
            const epuisee = stockDeTaille(etat, ctx, s) === 0;
            const courte = s.length <= 4;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={taille === s}
                disabled={epuisee}
                onClick={() => agir({ type: "taille", taille: s })}
                className={cn(
                  "h-19.5 min-w-16.5 cursor-pointer rounded-[26px] px-3.25 leading-none font-extrabold tracking-[-0.03em] not-disabled:not-aria-pressed:hover:bg-foreground/5 disabled:cursor-default disabled:text-[#77717f] aria-pressed:bg-foreground aria-pressed:text-white lg:h-23 lg:min-w-18.5 lg:px-4",
                  courte ? "text-[2.75rem] lg:text-[3.25rem]" : "text-[1.6875rem]",
                )}
                style={{ fontStretch: courte ? (LARGEURS[s] ?? "100%") : "84%" }}
              >
                <span className={cn(epuisee && "line-through decoration-3")}>{s}</span>
                {epuisee && <span className="mt-1 block text-sm font-semibold tracking-normal [font-stretch:100%]">{t("epuise")}</span>}
              </button>
            );
          })}
        </div>
      )}
      {plat && (
        <div className="mt-5 flex items-center gap-4 lg:gap-5.5">
          <svg viewBox="0 0 200 178" role="img" aria-label={t("guide", { l: plat[0], h: plat[1] })} className="w-33 shrink-0 lg:w-50">
            <path d="M62 20 78 14Q100 26 122 14L138 20 172 52 152 72 140 62V160H60V62L48 72 28 52Z" fill={teinte(couleurDe(etat, ctx))} stroke="#111" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M63 92H137M69 87l-6 5 6 5M131 87l6 5-6 5M184 16V160M179 22l5-6 5 6M179 154l5 6 5-6" fill="none" stroke="#111" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="text-[1.0625rem]">
            <p className="mb-1">{t.rich("large", { n: plat[0], b: grand })}</p>
            <p className="mb-1">{t.rich("long", { n: plat[1], b: grand })}</p>
            <Texte className="mt-2.5">{t("mesurer")}</Texte>
          </div>
        </div>
      )}
      {mesuree && prendUnDessin(produit) && (
        <Texte className={sizes.length > 0 ? "mt-3.5" : undefined}>{taille ? t.rich("surfaceTaille", { taille, l: cm(L), h: cm(H), b: gras }) : t.rich("surface", { l: cm(L), h: cm(H), b: gras })}</Texte>
      )}
      <Bloc titre={t(sizes.length > 0 ? "combienTaille" : "combien")} className={sizes.length === 0 && !mesuree ? "mt-0" : undefined}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-full border-2 border-foreground">
            <button type="button" aria-label={t("moins")} disabled={etat.quantite <= 1} onClick={() => agir({ type: "quantite", pas: -1 })} className={cn(pas, "rounded-l-full")}>
              −
            </button>
            <output aria-live="polite" className="min-w-9.5 text-center text-[1.3125rem] font-extrabold tabular-nums">
              {etat.quantite}
            </output>
            <button type="button" aria-label={t("plus")} disabled={etat.quantite >= max} onClick={() => agir({ type: "quantite", pas: 1 })} className={cn(pas, "rounded-r-full")}>
              +
            </button>
          </div>
          {etat.quantite >= max && max < 10 && <span>{t("reste", { n: max })}</span>}
        </div>
      </Bloc>
      <div className="mt-6 flex flex-col items-start gap-3.5 rounded-[30px] bg-lilas px-5.5 pt-5 pb-5.5">
        <div>
          <p className="text-[1.3125rem] leading-[1.15] font-extrabold tracking-[-0.025em]">{t("groupe")}</p>
          <Texte className="mt-1.5">{t(sizes.length > 0 ? "groupeTexte" : "groupeTexteSans")}</Texte>
        </div>
        <a href={groupe} className={bouton()}>
          {t("groupeBouton")}
        </a>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Le panneau

/** Ce qu'il faut régler ou savoir avant le contenu de l'onglet : face perdue, broderie impossible, dos encore vide. */
function Annonces() {
  const t = useTranslations("etabli");
  const locale = useLocale();
  const { etat, agir, ctx, produit, currency, creation } = useEtabli();
  const { dessin, face, onglet } = etat;
  if (dessin.perdu) {
    const avant = produitCourant({ dessin: { ...dessin, produitId: dessin.perdu } }, ctx).objet;
    const { perdu } = dessin;
    return (
      <div role="status" className="mb-5.5">
        <Avis
          titre={t("objet.uneFace", { objet: produit.objet })}
          actions={
            <>
              <button type="button" className={bouton(true, "min-h-11 px-4.5 lg:min-h-12 lg:px-5.5")} onClick={() => agir({ type: "garderDevant" })}>
                {t("objet.garder")}
              </button>
              <button type="button" className={lien} onClick={() => agir({ type: "dosDevant" })}>
                {t("objet.dosDevant")}
              </button>
              <button type="button" className={lien} onClick={() => agir({ type: "objet", produitId: perdu })}>
                {t("objet.revenir", { objet: avant })}
              </button>
            </>
          }
        >
          {t("objet.uneFaceTexte", { objet: avant })}
        </Avis>
      </div>
    );
  }
  if (onglet === "objet" && dessin.brode && !produit.techniques.broderie && creation.devant.calques.length > 0)
    return (
      <Avis doux titre={t("objet.pasBrode")} className="mb-5.5">
        {t("objet.pasBrodeTexte")}
      </Avis>
    );
  if (face === "dos" && dessin.faces.dos.length === 0 && prendUnDessin(produit) && onglet !== "objet" && onglet !== "taille" && onglet !== "tressage") {
    const { impression, broderie } = produit.techniques;
    const brode = creation.dos.broderie && broderie;
    const cents = (brode ? broderie : impression)?.cents ?? 0;
    return (
      <div className="mb-6.5">
        <h2 className={cn(TITRE, "mb-2.5 text-[2.375rem] lg:text-[3.125rem]")}>{t("dos.titre")}</h2>
        {cents > 0 && <Texte>{t(brode ? "dos.texteDes" : "dos.texte", { prix: formatPrice(cents, currency, locale) })}</Texte>}
        <div className="mt-4 flex flex-wrap gap-2.5 lg:gap-3.5">
          {dessin.faces.devant.length > 0 && (
            <button type="button" className={bouton(true)} onClick={() => agir({ type: "copierDevant" })}>
              {t("dos.copier")}
            </button>
          )}
          {produit.texteMax > 0 && (
            <button type="button" className={bouton()} onClick={() => agir({ type: "ajouterTexte" })}>
              {t("texte.ajouter")}
            </button>
          )}
        </div>
      </div>
    );
  }
  return null;
}

export function Panneau({ champ }: { champ: React.RefObject<HTMLInputElement | null> }) {
  const { onglet } = useEtabli().etat;
  return (
    <>
      <Annonces />
      {onglet === "idees" && <Idees />}
      {onglet === "texte" && <TexteOnglet champ={champ} />}
      {onglet === "photo" && <Photo />}
      {(onglet === "dessin" || onglet === "forme") && <Motifs genre={onglet} />}
      {onglet === "tressage" && <Tressage />}
      {onglet === "objet" && <Objet />}
      {onglet === "taille" && <Taille />}
    </>
  );
}
