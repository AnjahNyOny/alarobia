"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { Creation } from "@/lib/creations/creations";
import type { Face } from "@/lib/creations/faces";
import { policesDe } from "@/lib/creations/polices";
import { TOUS_OBJETS, vueDe, zoneUtile, type CleToutObjet } from "@/lib/creations/objets";
import { calqueChoisi, couleurDe, encreDuFond, regleUnCalque, teinte, tressageDe, vueDeFace, zoneDe, type CalqueAtelier } from "@/lib/etabli/atelier";
import { rapportDe } from "@/lib/etabli/produit";
import { cn } from "@/lib/utils";
import { bouton, ObjetTeinte, useCm } from "./commandes";
import { useEtabli, type Moteur } from "./contexte";


/** Dernier dessin à l'écran : repris tel quel quand la fiche d'un autre objet s'affiche, le temps de la première peinture. */
let dernier: { toile: HTMLCanvasElement; cle: string } | null = null;

type Vue = { objet: CleToutObjet; face: Face; rapport: number | undefined; creation: Creation; couleur: string };

/**
 * Peint `vue` à la largeur du canevas : le dernier état demandé l'emporte, un dessin à la fois. Pendant un geste, un pixel
 * par point suffit ; au repos, deux. Rend l'objet et la face réellement à l'écran.
 */
function usePeinture(moteur: Moteur | null, vue: Vue, geste: boolean, essai: number, onPeint: (c: Creation) => void, onEchec: () => void) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [largeur, setLargeur] = useState(0);
  const cle = `${vue.objet} ${vue.face}`;
  const [montre, setMontre] = useState("");

  useLayoutEffect(() => {
    const canevas = toile.current;
    if (!canevas) return;
    if (dernier && dernier.toile !== canevas) {
      canevas.width = dernier.toile.width;
      canevas.height = dernier.toile.height;
      canevas.getContext("2d")?.drawImage(dernier.toile, 0, 0);
      setMontre(dernier.cle);
    }
    const observateur = new ResizeObserver(() => setLargeur(canevas.clientWidth));
    observateur.observe(canevas);
    return () => observateur.disconnect();
  }, []);

  const attente = useRef<{ vue: Vue; densite: number; cle: string } | null>(null);
  const occupe = useRef(false);
  const signature = JSON.stringify(vue);
  const peinte = useRef("");
  useEffect(() => {
    const canevas = toile.current;
    if (!moteur || !canevas || !largeur) return;
    const peindre = async () => {
      if (occupe.current) return;
      occupe.current = true;
      while (attente.current) {
        const { vue: v, densite, cle: c } = attente.current;
        attente.current = null;
        try {
          if (await moteur.peindre(canevas, v, { largeur, densite })) {
            dernier = { toile: canevas, cle: c };
            setMontre(c);
            onPeint(v.creation);
          }
        } catch {
          onEchec();
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      occupe.current = false;
    };
    const demander = (densite: number) => {
      const voulue = `${signature} ${largeur} ${essai} ${densite}`;
      if (peinte.current === voulue) return;
      peinte.current = voulue;
      attente.current = { vue: JSON.parse(signature) as Vue, densite, cle };
      void peindre();
    };
    const fine = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (geste) demander(1);
    const minuterie = setTimeout(() => demander(fine), geste ? 300 : 0);
    return () => clearTimeout(minuterie);
  }, [moteur, signature, cle, geste, largeur, essai, onPeint, onEchec]);

  return { toile, montre: montre || null, aJour: montre === cle };
}

/** Une face de l'objet, peinte, avec ce qu'on pose par-dessus dans sa zone à personnaliser. */
function Face({ face, nomAccessible, geste = false, priority, className, style, children }: { face: Face; nomAccessible: string; geste?: boolean; priority?: boolean; className?: string; style?: React.CSSProperties; children?: (aJour: boolean) => ReactNode }) {
  const { etat, ctx, produit, taille, moteur, essai, noterPolices, signalerEchec } = useEtabli();
  const rapport = rapportDe(produit, taille);
  const couleur = teinte(couleurDe(etat, ctx));
  const vue: Vue = { objet: produit.objet, face, rapport, creation: vueDeFace(etat, ctx, face), couleur };
  const onPeint = useCallback((c: Creation) => noterPolices(policesDe(c)), [noterPolices]);
  const { toile, montre, aJour } = usePeinture(moteur, vue, geste, essai, onPeint, signalerEchec);
  const { dimensions } = vueDe(produit.objet, face);
  const [x, y, l, h] = zoneUtile(produit.objet, face, rapport);
  return (
    <div className={cn("relative", className)} style={{ aspectRatio: dimensions.join("/"), "--forme": dimensions[0] / dimensions[1], ...style } as React.CSSProperties}>
      <span className={cn("absolute inset-0", montre && "invisible")}>
        <ObjetTeinte objet={produit.objet} face={face} couleur={couleur} priority={priority} />
      </span>
      <canvas ref={toile} role="img" aria-label={nomAccessible} className="absolute inset-0 size-full object-contain" />
      <div data-zone className="absolute" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${l * 100}%`, height: `${h * 100}%` }}>
        {children?.(aJour)}
      </div>
    </div>
  );
}

const borner = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const TOUCHES: Record<string, readonly ["x" | "y" | "taille", number]> = { ArrowLeft: ["x", -2], ArrowRight: ["x", 2], ArrowUp: ["y", -2], ArrowDown: ["y", 2], "+": ["taille", 2], "-": ["taille", -2] };

type Geste = { id: number; poignee: "taille" | "rotation" | null; x: number; y: number; de: CalqueAtelier; largeur: number; hauteur: number; cx: number; cy: number; bouge: boolean; nom: string };
let gestes = 0;

/**
 * Zone encore vide : son cadre, et l'invite réglée sur la place qu'il laisse. Phrase entière dans un grand cadre, courte
 * et resserrée dans un petit ou un étroit ; sous 12 px lisibles, le cadre seul (le bouton du bas dit déjà quoi faire).
 */
function Invite({ rond, encre, cachee, court, children }: { rond: boolean; encre: string; cachee: boolean; court: string; children: ReactNode }) {
  return (
    <div data-invite className="pointer-events-none absolute inset-0 [container-type:size]" style={{ color: encre }} hidden={cachee}>
      <p className={cn("grid size-full place-items-center border-[2.5px] border-dashed border-current text-center leading-[1.25] font-[650]", rond ? "rounded-[50%] p-[15%]" : "rounded-[min(22px,14cqmin)] p-0.5")}>
        <span className="hidden max-w-[90%] text-[clamp(0.8125rem,10cqw,1.125rem)] [@container_(min-width:8.25rem)_and_(min-height:7rem)]:block">{children}</span>
        <span className="hidden text-[clamp(0.75rem,15cqw,0.875rem)] [@container_(min-width:4rem)]:px-[8%] [font-stretch:80%] [@container_(min-width:8.25rem)_and_(min-height:7rem)]:hidden [@container_(min-width:2.75rem)_and_(min-height:5rem)]:block [@container_(min-width:7.5rem)_and_(min-height:2.25rem)]:block">{court}</span>
      </p>
    </div>
  );
}

/** La scène : l'objet, son dessin, et de quoi le déplacer, l'agrandir et le tourner au doigt, à la souris ou au clavier. */
export function Scene({ nomDe, children }: { nomDe: (c: CalqueAtelier) => string; children?: ReactNode }) {
  const t = useTranslations("etabli.scene");
  const { etat, ctx, agir, produit, mesurer, alerteDe, echec, reessayer } = useEtabli();
  const cm = useCm();
  const { face } = etat;
  const calques = etat.dessin.faces[face];
  const choisi = calqueChoisi(etat);
  const editable = regleUnCalque(etat);
  const { L, H, mesuree } = zoneDe(etat, ctx, face);
  const geste = useRef<Geste | null>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);

  const saisir = (e: PointerEvent<HTMLElement>, c: CalqueAtelier, poignee: Geste["poignee"]) => {
    if (e.button !== 0 || geste.current || !zone.current) return;
    e.preventDefault();
    e.stopPropagation();
    // Un champ garde sinon son texte en suspens : le quitter termine l'écriture.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    zone.current.setPointerCapture(e.pointerId);
    if (!poignee) agir({ type: "choisir", id: c.id });
    const r = zone.current.getBoundingClientRect();
    geste.current = { id: e.pointerId, poignee, x: e.clientX, y: e.clientY, de: c, largeur: r.width, hauteur: r.height, cx: r.left + (r.width * c.x) / 100, cy: r.top + (r.height * c.y) / 100, bouge: false, nom: `geste ${++gestes}` };
  };
  const bouger = (e: PointerEvent) => {
    const g = geste.current;
    if (!g || g.id !== e.pointerId) return;
    // Toucher pour choisir ne doit rien déplacer.
    if (!g.bouge && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return;
    g.bouge = true;
    const { de } = g;
    const valeurs = () => {
      if (g.poignee === "taille") return { taille: Math.round(borner((de.taille * Math.hypot(e.clientX - g.cx, e.clientY - g.cy)) / Math.max(8, Math.hypot(g.x - g.cx, g.y - g.cy)), 5, 120)) };
      if (g.poignee === "rotation") {
        const tourne = ((Math.atan2(e.clientY - g.cy, e.clientX - g.cx) - Math.atan2(g.y - g.cy, g.x - g.cx)) * 180) / Math.PI;
        const angle = Math.round((((de.rotation ?? 0) + tourne + 540) % 360) - 180);
        return { rotation: Math.abs(angle) < 3 ? 0 : angle };
      }
      const x = Math.round(borner(de.x + ((e.clientX - g.x) / g.largeur) * 100, 0, 100));
      return { x: Math.abs(x - 50) < 2 ? 50 : x, y: Math.round(borner(de.y + ((e.clientY - g.y) / g.hauteur) * 100, 0, 100)) };
    };
    agir({ type: "modifier", valeurs: valeurs(), geste: g.nom });
  };
  const lacher = (e: PointerEvent) => {
    const g = geste.current;
    if (!g || g.id !== e.pointerId) return;
    geste.current = null;
    agir({ type: "finGeste" });
    // Les flèches prennent le relais, sans ouvrir de clavier sur téléphone.
    cadre.current?.focus({ preventScroll: true });
  };
  const clavier = (e: KeyboardEvent) => {
    const touche = TOUCHES[e.key];
    if (!touche || !choisi || e.target !== e.currentTarget) return;
    e.preventDefault();
    const [champ, pas] = touche;
    agir({ type: "modifier", valeurs: { [champ]: champ === "taille" ? borner(choisi.taille + pas, 5, 120) : borner(choisi[champ] + pas, 0, 100) }, geste: "clavier" });
  };

  const place = (c: CalqueAtelier) => {
    if (!mesurer) return null;
    const b = mesurer(c, L, H);
    return { left: `${(b.cx / L) * 100}%`, top: `${(b.cy / H) * 100}%`, width: `${(b.largeur / L) * 100}%`, height: `${(b.hauteur / H) * 100}%`, transform: `translate(-50%,-50%) rotate(${b.rotation}deg)` };
  };
  const alerte = alerteDe(choisi);

  return (
    <div className="[container-type:size] relative flex size-full items-center justify-center">
      <Face
        face={face}
        geste={etat.geste !== ""}
        priority
        nomAccessible={t("vue", { nom: produit.nom, face })}
        className="w-[min(100cqw,var(--max),calc(min(100cqh,var(--max))*var(--forme)))]"
      >
        {(aJour) => (
          <div ref={zone} className="absolute inset-0" onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}>
            {calques.length === 0 && (
              <Invite rond={"rond" in TOUS_OBJETS[produit.objet]} encre={encreDuFond(etat, ctx)} cachee={tressageDe(etat, ctx) !== null} court={t(face === "dos" ? "zoneDosCourt" : "zoneCourt")}>
                {face === "dos" ? t("zoneDos") : mesuree ? t("zoneCm", { l: cm(L), h: cm(H) }) : t("zone")}
              </Invite>
            )}
            {aJour && calques.map((c) => <div key={c.id} data-calque={c.type} className="absolute cursor-move touch-none p-1.5 [box-sizing:content-box]" style={place(c) ?? { display: "none" }} onPointerDown={(e) => saisir(e, c, null)} />)}
            {aJour && editable && choisi && (
              <div
                ref={cadre}
                tabIndex={0}
                role="group"
                aria-label={t("cadre", { nom: nomDe(choisi) })}
                onKeyDown={clavier}
                onBlur={() => agir({ type: "finGeste" })}
                className={cn(
                  "pointer-events-none absolute rounded-[4px] border-2 border-foreground p-1.5 outline-2 -outline-offset-4 outline-white [box-sizing:content-box] focus-visible:shadow-[0_0_0_5px_#fff,0_0_0_8px_var(--foreground)] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white",
                  alerte && !alerte.douce && "border-dashed",
                )}
                style={place(choisi) ?? { display: "none" }}
              >
                {(["rotation", "taille"] as const).map((p) => (
                  <span
                    key={p}
                    aria-hidden
                    data-poignee={p}
                    onPointerDown={(e) => saisir(e, choisi, p)}
                    className={cn("pointer-events-auto absolute size-6.5 touch-none rounded-full border-2 border-foreground bg-white after:absolute after:-inset-2.5 after:content-['']", p === "taille" ? "-right-5.5 -bottom-5.5 cursor-nwse-resize" : "-top-11 left-1/2 -ml-3.25 cursor-grab")}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </Face>
      {echec && (
        <div role="alert" className="absolute inset-x-4 top-1/2 z-10 mx-auto flex w-fit max-w-90 -translate-y-1/2 flex-col items-center gap-2.5 rounded-[24px] bg-white p-4 text-center">
          <p>{t("echec")}</p>
          <button type="button" className={bouton(true, "min-h-11")} onClick={reessayer}>
            {t("reessayer")}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}

/** À la relecture : l'objet fini, ses deux faces côte à côte si le dos est dessiné. */
export function SceneRelue() {
  const t = useTranslations("etabli");
  const { produit, creation } = useEtabli();
  const faces: Face[] = creation.dos.calques.length > 0 ? ["devant", "dos"] : ["devant"];
  return (
    <div className="[container-type:size] flex size-full items-center justify-center gap-3" style={{ "--n": faces.length } as React.CSSProperties}>
      {faces.map((f) => (
        <figure key={f} className="flex flex-col items-center gap-2">
          <Face face={f} nomAccessible={t("scene.vue", { nom: produit.nom, face: f })} className="w-[min(calc(100cqw/var(--n)-10px),var(--max),calc(min(100cqh-40px,var(--max))*var(--forme)))]" />
          {faces.length > 1 && <figcaption className="text-[1.0625rem] font-bold">{t(`faces.${f}`)}</figcaption>}
        </figure>
      ))}
    </div>
  );
}
