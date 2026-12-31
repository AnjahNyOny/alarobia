import type { Etat } from "@/lib/etabli/atelier";

/**
 * Travail en cours, gardé pour l'onglet : en mémoire, pour passer d'une fiche à l'autre sans rien perdre ni clignoter ;
 * dans `sessionStorage`, pour le retrouver après un rechargement. Une clé par fiche et par lien (prénom, idée, couleur, création du panier).
 */
const PREFIXE = "etabli:";
let memoire: { cle: string; etat: Etat } | null = null;

export const cleBrouillon = (slug: string, depart: { perso: string; idee: string; couleur: string; creation: string } | null) =>
  `${slug}?${depart ? `${depart.perso}&${depart.idee}${depart.couleur && `&couleur=${depart.couleur}`}${depart.creation && `&${depart.creation}`}` : "&"}`;

/** Toujours vide au premier affichage de la page : le HTML du serveur et celui du navigateur restent les mêmes. */
export const enMemoire = (cle: string) => (memoire?.cle === cle ? memoire.etat : null);

export function garder(cle: string, etat: Etat) {
  memoire = { cle, etat };
  try {
    sessionStorage.setItem(PREFIXE + cle, JSON.stringify({ ...etat, passe: [] }));
  } catch {
    // Navigation privée ou mémoire pleine : le brouillon reste en mémoire.
  }
}

/** Ce que le navigateur avait gardé, à relire avec `relireEtat`. */
export function relire(cle: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(PREFIXE + cle) ?? "null");
  } catch {
    return null;
  }
}

export function effacer(cle: string) {
  if (memoire?.cle === cle) memoire = null;
  try {
    sessionStorage.removeItem(PREFIXE + cle);
  } catch {}
}
