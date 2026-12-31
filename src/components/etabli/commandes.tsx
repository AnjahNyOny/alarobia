"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { DESSINS, FORMES, type CleDessin, type CleForme, type Couche } from "@/lib/creations/dessins";
import { TOUS_OBJETS, vueDe, type CleToutObjet, type FaceObjet } from "@/lib/creations/objets";
import { reliefDe } from "@/lib/creations/relief";
import { cn } from "@/lib/utils";
import type { Alerte, Remede } from "@/lib/etabli/atelier";
import { useEtabli, type Moteur } from "./contexte";

/** Boutons de L'établi : contour noir, corps de texte entier. `plein` : l'action principale. */
export const bouton = (plein = false, className?: string) =>
  cn(
    "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border-2 border-foreground px-5.5 text-base font-[650] whitespace-nowrap aria-disabled:cursor-default disabled:cursor-default",
    plein ? "bg-foreground text-white hover:bg-[color-mix(in_oklab,var(--foreground),white_18%)]" : "hover:bg-foreground/6",
    className,
  );
export const lien = "min-h-11 cursor-pointer font-bold underline underline-offset-[3px]";
export const Texte = ({ className, children }: { className?: string; children: ReactNode }) => <p className={cn("max-w-[27rem] text-base leading-[1.4]", className)}>{children}</p>;

export function Bloc({ titre, className, children }: { titre: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={titre} className={cn("mt-6 min-w-0", className)}>
      <h3 className="mb-2.5 text-base font-bold">{titre}</h3>
      {children}
    </div>
  );
}

/** Encadré jaune (à corriger) ou lilas (bon à savoir), avec ses boutons. */
export function Avis({ titre, doux, className, children, actions }: { titre: string; doux?: boolean; className?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className={cn("rounded-[24px] px-4.5 pt-3.5 pb-4 text-base leading-[1.4] lg:rounded-[26px] lg:px-5.5 lg:pt-4.5 lg:pb-5", doux ? "bg-[#efeafe]" : "bg-jaune", className)}>
      <p className="text-[1.1875rem] font-extrabold tracking-[-0.025em] lg:text-[1.3125rem]">{titre}</p>
      <p className="mt-1">{children}</p>
      {actions && <div className="mt-2.5 flex flex-wrap items-center gap-x-4.5 gap-y-1 lg:mt-3.5">{actions}</div>}
    </div>
  );
}

const nombre = (n: number, locale: string) => new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 1 }).format(n);
/** Millimètres écrits en centimètres dans la langue du client. */
export function useCm() {
  const locale = useLocale();
  return (mm: number, precis = false) => nombre(precis ? mm / 10 : Math.round(mm / 10), locale);
}

export function AvisAlerte({ alerte, className, remede }: { alerte: Alerte; className?: string; remede: (r: Remede, premier: boolean) => ReactNode }) {
  const t = useTranslations("etabli.alertes");
  const locale = useLocale();
  const { mm } = alerte.valeurs;
  const valeurs = { ...alerte.valeurs, ...(typeof mm === "number" && { mm: nombre(mm, locale) }) };
  return (
    <Avis titre={t(`${alerte.cle}.titre`, valeurs)} doux={alerte.douce} className={className} actions={alerte.remedes.length > 0 && alerte.remedes.map((r, i) => remede(r, i === 0))}>
      {t(`${alerte.cle}.texte`, valeurs)}
    </Avis>
  );
}

// ---------------------------------------------------------------- Couleurs et curseurs

const ENCRES = { noir: "#111111", blanc: "#FFFFFF", orange: "#FF5A36", rose: "#F0378F", jaune: "#FFC933", vert: "#0E8F5B", bleu: "#2F5BEA", violet: "#7A5CF0", brun: "#8A3412", ciel: "#8FD3F4" } as const;
const PASTILLE = "relative size-11 shrink-0 cursor-pointer rounded-full border-3 border-transparent aria-pressed:border-foreground";
const ROND = "absolute inset-1 rounded-full border border-black/20";

export function Pastille({ couleur, nom, choisie, onClick, epuisee }: { couleur: string; nom: string; choisie: boolean; onClick: () => void; epuisee?: boolean }) {
  return (
    <button type="button" className={cn(PASTILLE, "disabled:cursor-default")} aria-label={nom} title={nom} aria-pressed={choisie} onClick={onClick} disabled={epuisee}>
      <span aria-hidden className={cn(ROND, "overflow-hidden", epuisee && "opacity-45")} style={{ background: couleur }}>
        {epuisee && <span className="absolute top-1/2 -left-1 h-1 w-12 -translate-y-1/2 -rotate-45 border-y border-black bg-white" />}
      </span>
    </button>
  );
}

export function Encres({ titre, valeur, vide, onChange, onFini }: { titre: string; valeur: string | undefined; vide?: boolean; onChange: (c: string | undefined, libre?: boolean) => void; onFini: () => void }) {
  const t = useTranslations("etabli");
  const actuelle = valeur?.toUpperCase();
  const libre = actuelle !== undefined && !Object.values<string>(ENCRES).includes(actuelle);
  return (
    <Bloc titre={titre}>
      <div className="-ml-1 flex flex-wrap gap-1">
        {vide && <Pastille couleur="linear-gradient(135deg,#fff 46%,#d00 46% 54%,#fff 54%)" nom={t("reglages.aucun")} choisie={!valeur} onClick={() => onChange(undefined)} />}
        {Object.entries(ENCRES).map(([cle, c]) => (
          <Pastille key={cle} couleur={c} nom={t(`encres.${cle as keyof typeof ENCRES}`)} choisie={actuelle === c} onClick={() => onChange(c)} />
        ))}
        <label title={t("reglages.libre")} className={cn(PASTILLE, "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring", libre && "border-foreground")}>
          <span aria-hidden className={ROND} style={{ background: "conic-gradient(#f0378f,#ffc933,#0e8f5b,#2f5bea,#7a5cf0,#f0378f)" }} />
          <input type="color" aria-label={t("reglages.libre")} value={valeur ?? "#FF5A36"} onChange={(e) => onChange(e.target.value, true)} onBlur={onFini} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
      </div>
    </Bloc>
  );
}

export function Curseur({ nom, valeur, min, max, lu, onChange, onFini }: { nom: string; valeur: number; min: number; max: number; lu: string; onChange: (n: number) => void; onFini: () => void }) {
  const v = Math.round(valeur);
  return (
    <label className="grid min-h-11 grid-cols-[4.75rem_minmax(0,1fr)_3.9rem] items-center gap-3 text-base font-semibold">
      <span>{nom}</span>
      <input type="range" min={Math.min(min, v)} max={Math.max(max, v)} value={v} aria-valuetext={lu} onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onFini} onBlur={onFini} className="h-11 w-full min-w-0 cursor-pointer accent-foreground" />
      <span aria-hidden className="text-right whitespace-nowrap tabular-nums">
        {lu}
      </span>
    </label>
  );
}

/** Deux choix côte à côte : devant ou dos, imprimé ou brodé. */
export function Bascule<K extends string>({ nom, choix, valeur, onChange }: { nom: string; choix: readonly (readonly [K, string])[]; valeur: K; onChange: (k: K) => void }) {
  return (
    <div role="group" aria-label={nom} className="inline-flex rounded-full border-2 border-foreground bg-white">
      {choix.map(([cle, mot]) => (
        <button key={cle} type="button" aria-pressed={valeur === cle} onClick={() => onChange(cle)} className="min-h-11 cursor-pointer px-3 select-none text-[0.9375rem] font-[650] whitespace-nowrap max-[419px]:px-2.25 max-[419px]:[font-stretch:88%] max-[374px]:px-1.75 max-[374px]:text-[0.8125rem] first:rounded-l-full last:rounded-r-full aria-pressed:bg-foreground aria-pressed:text-white lg:px-4.5 lg:text-base">
          {mot}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Vignettes

/** Case à toucher d'une grille : forme, dessin, idée, objet. */
export const CASE = "flex min-w-0 cursor-pointer items-center justify-center rounded-[20px] border-3 border-transparent p-[3px] text-[0.9375rem] leading-[1.2] font-[650] hover:border-black/12 aria-pressed:border-foreground";

export const Forme = ({ forme }: { forme: CleForme }) => (
  <svg viewBox="-12 -12 124 124" aria-hidden className="size-18.5">
    <path d={FORMES[forme]} />
  </svg>
);

export const Dessin = ({ dessin }: { dessin: CleDessin }) => (
  <svg viewBox="-8 -8 116 116" aria-hidden className="size-18.5">
    {DESSINS[dessin].map((c: Couche, i: number) =>
      c.tours ? c.tours.map((a) => <path key={`${i} ${a}`} d={c.trace} fill={c.couleur} transform={`rotate(${a} 50 50)`} />) : <path key={i} d={c.trace} fill={c.couleur} transform={c.matrice && `matrix(${c.matrice.join(" ")})`} />,
    )}
  </svg>
);

/**
 * Photo d'un objet dans sa couleur, sans le moteur : la couleur est multipliée par la photo, comme au tressage ; une
 * couleur sombre y reprend son relief (`relief.ts`).
 * `priority` : la photo de la scène, écrite dans le HTML du serveur.
 */
export function ObjetTeinte({ objet, face = "devant", couleur, alt = "", priority }: { objet: CleToutObjet; face?: FaceObjet; couleur: string; alt?: string; priority?: boolean }) {
  const { image, dimensions } = vueDe(objet, face);
  const { corps, fixe }: { corps?: readonly (readonly [number, number])[]; fixe?: boolean } = TOUS_OBJETS[objet];
  const teinte = couleur.toLowerCase() !== "#ffffff" && !fixe;
  const relief = teinte ? reliefDe(couleur) : null;
  const decoupe = { maskImage: `url(${image})`, maskSize: "100% 100%", ...(corps && { clipPath: `polygon(${corps.map(([x, y]) => `${x * 100}% ${y * 100}%`).join(",")})` }) };
  return (
    // `isolate` : la multiplication reste entre la couleur et la photo, sans toucher au fond de la page.
    <span className="relative isolate block size-full">
      {/* Fichier tel quel : le moteur demande le même, il n'est téléchargé qu'une fois. */}
      <Image src={image} alt={alt} width={dimensions[0]} height={dimensions[1]} unoptimized preload={priority} loading={priority ? undefined : "lazy"} className="block size-full" />
      {teinte && <span aria-hidden className="absolute inset-0 mix-blend-multiply" style={{ background: couleur, ...decoupe }} />}
      {relief && (
        <span
          aria-hidden
          className="absolute inset-0 mix-blend-screen"
          style={{
            background: `linear-gradient(${relief.teinte} 0 100%), linear-gradient(${relief.seuil} 0 100%), url(${image}) 0 0 / 100% 100%`,
            backgroundBlendMode: "multiply, color-burn, normal",
            opacity: relief.force,
            ...decoupe,
          }}
        />
      )}
    </span>
  );
}

let file: Promise<unknown> = Promise.resolve();
/** Une petite peinture à la fois, en laissant la main au navigateur entre deux. */
function enFile(peindre: () => Promise<unknown>) {
  file = file.then(() => new Promise((r) => setTimeout(r))).then(peindre).catch(() => {});
}

/** Canevas peint par le moteur, à l'approche de l'écran, puis à chaque changement de `cle`. */
export function Vignette({ peindre, cle, className, style }: { peindre: (moteur: Moteur, toile: HTMLCanvasElement, densite: number) => Promise<unknown>; cle: string; className?: string; style?: React.CSSProperties }) {
  const { moteur } = useEtabli();
  const toile = useRef<HTMLCanvasElement>(null);
  const peinte = useRef("");
  const tache = useRef(peindre);
  useEffect(() => {
    tache.current = peindre;
  });
  useEffect(() => {
    const canevas = toile.current;
    if (!moteur || !canevas || peinte.current === cle) return;
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    let annulee = false;
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (!entree.isIntersecting) return;
        observateur.disconnect();
        minuterie = setTimeout(
          () =>
            enFile(async () => {
              if (annulee) return;
              await tache.current(moteur, canevas, Math.min(2, window.devicePixelRatio || 1));
              peinte.current = cle;
            }),
          // La première fois tout de suite ; ensuite, une fois que le client a fini d'écrire.
          peinte.current ? 250 : 0,
        );
      },
      { rootMargin: "200px" },
    );
    observateur.observe(canevas);
    return () => {
      annulee = true;
      clearTimeout(minuterie);
      observateur.disconnect();
    };
  }, [moteur, cle]);
  return <canvas ref={toile} aria-hidden className={cn("block", className)} style={style} />;
}
