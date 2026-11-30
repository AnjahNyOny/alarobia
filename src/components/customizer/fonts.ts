import type { CSSProperties } from "react";
import { Baloo_2, Caveat, Lora } from "next/font/google";
import { FONT_BY_KEY, FONT_CATALOG, type FontKey } from "@/lib/customization";

/**
 * Polices proposées pour le texte imprimé.
 * - Les 4 polices de base (« Enseigne » via `--font-archivo`, plus Baloo 2, Lora et Caveat via `next/font/google`
 *   sans préchargement) sont disponibles tout de suite sans bloquer l'affichage initial.
 * - Les 35 polices exotiques / décoratives sont chargées à la demande dans le navigateur via Google Fonts
 *   dès que le client ouvre l'onglet « Personnaliser », sans alourdir la fiche produit au chargement.
 */
const ronde = Baloo_2({ subsets: ["latin"], display: "swap", preload: false });
const classique = Lora({ subsets: ["latin"], display: "swap", preload: false });
const manuscrite = Caveat({ subsets: ["latin"], display: "swap", preload: false });

const SITE_FONT = "var(--font-archivo)";
let siteFamily: string | undefined;
/** Un canevas ne comprend pas les variables CSS : on lui donne le nom réel de la police du site, lu une fois. */
const resolve = (family: string) =>
  family === SITE_FONT ? (siteFamily ??= getComputedStyle(document.documentElement).getPropertyValue("--font-archivo").trim() || "sans-serif") : family;

const BASE_FAMILIES: Partial<Record<FontKey, string>> = {
  enseigne: SITE_FONT,
  ronde: ronde.style.fontFamily,
  classique: classique.style.fontFamily,
  manuscrite: manuscrite.style.fontFamily,
};

function faceOf(font: FontKey) {
  const def = FONT_BY_KEY[font] ?? FONT_BY_KEY.enseigne;
  const base = BASE_FAMILIES[font];
  const googleFamily = "googleFamily" in def ? def.googleFamily : undefined;
  const family = base ?? `"${googleFamily}", sans-serif`;
  const stretch: "condensed" | "normal" = "stretch" in def && def.stretch === "condensed" ? "condensed" : "normal";
  return { family, weight: def.weight, stretch, isExotic: Boolean(googleFamily) };
}

let exoticInjected = false;

/**
 * Injecte la feuille Google Fonts des polices exotiques dans le navigateur (une seule fois, à la demande).
 * Sans effet côté serveur ; ne rajoute aucun `<link rel="stylesheet">` au HTML initial.
 */
export function loadExoticFonts() {
  if (exoticInjected || typeof document === "undefined") return;
  exoticInjected = true;
  if (document.getElementById("alarobia-exotic-fonts")) return;

  const families = FONT_CATALOG.flatMap((f) => {
    if (!("googleFamily" in f) || !f.googleFamily) return [];
    const encoded = encodeURIComponent(f.googleFamily).replace(/%20/g, "+");
    return [f.weight !== 400 ? `family=${encoded}:wght@${f.weight}` : `family=${encoded}`];
  });
  if (families.length === 0) return;

  const link = document.createElement("link");
  link.id = "alarobia-exotic-fonts";
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
  document.head.appendChild(link);
}

/** Police d'un canevas (`ctx.font`) pour une police du dessin et un corps en pixels. */
export function fontCss(font: FontKey, px: number) {
  const { family, weight, stretch } = faceOf(font);
  return `${weight} ${stretch} ${px}px ${resolve(family)}`;
}

/** Style d'un élément HTML écrit dans cette police (le bouton qui la propose). */
export function fontStyle(font: FontKey): CSSProperties {
  const { family, weight, stretch } = faceOf(font);
  return { fontFamily: family, fontWeight: weight, fontStretch: stretch };
}

/** Indique si cette police vient de la collection exotique chargée à la demande. */
export function isExoticFont(font: FontKey): boolean {
  return faceOf(font).isExotic;
}
