import type { CleCreation } from "./creations/creations";
import type { CleObjet } from "./creations/objets";
import { PRENOM_MAX } from "./creations/prenom";
import { prenomDe } from "./compte";
import { plusLong } from "./fabrication";
import { prixCreation, produitsParObjet, type ProduitPersonnalisable } from "./home";
import type { Days } from "./techniques";

/** Ce que montrent le panier et la commande. Fonctions pures. */

const tient = (mot: string | undefined) => (mot && mot.length <= PRENOM_MAX && !/\s/.test(mot) ? mot : undefined);

/** Mot écrit sur le harona du panier : le prénom du compte, sinon le premier texte personnalisé s'il tient en un mot. */
export const motDuPanier = (nomDuCompte: string | null | undefined, textes: readonly string[]) => tient(prenomDe(nomDuCompte ?? "")) ?? tient(textes[0]?.trim());

/** L'article que les autres attendent pour partir ; `null` si tout est prêt en même temps. */
export function quiRetient<A extends { fabrication: Days }>(articles: readonly A[]): A | null {
  const long = plusLong(articles);
  return long && articles.some((a) => a.fabrication.maxDays < long.fabrication.maxDays) ? long : null;
}

/** Créations proposées sous le panier, dans l'ordre. Toutes ont leur image fabriquée à l'avance. `largeur` : en pixels, sur la maquette de 1440. */
export const SUGGESTIONS = [
  { objet: "tote", creation: "letchi", largeur: 150 },
  { objet: "gourde", creation: "debout2", couleur: "#FFD0E4", largeur: 84 },
  { objet: "casquette", creation: "royal", couleur: "#2F5BEA", largeur: 220 },
  { objet: "tasse", creation: "photo", largeur: 180 },
  { objet: "tshirt", creation: "taxi", couleur: "#FFD0E4", largeur: 240 },
  { objet: "body", creation: "letchi", largeur: 200 },
  { objet: "coque", creation: "papillon", couleur: "#FFC933", largeur: 120 },
  // Le tressage pèse trois fois plus que les autres images : proposé seulement quand il en manque.
  { objet: "coussin", creation: "tresse", largeur: 220 },
] as const satisfies readonly { objet: CleObjet; creation: CleCreation; couleur?: string; largeur: number }[];

const PROPOSES_MAX = 4;

/** Objets en vente à proposer, sauf ceux dont le gabarit (`customTemplate`) est déjà au panier. */
export function aProposer<P extends ProduitPersonnalisable>(produits: readonly P[], gabaritsAuPanier: readonly string[]) {
  const enVente = produitsParObjet(produits.filter((p) => !gabaritsAuPanier.includes(p.customTemplate)));
  return SUGGESTIONS.flatMap((s) => {
    const produit = enVente[s.objet];
    return produit ? [{ objet: s.objet, creation: s.creation, couleur: "couleur" in s ? s.couleur : undefined, largeur: s.largeur, produit, prixCents: prixCreation(produit, s.objet, s.creation) }] : [];
  }).slice(0, PROPOSES_MAX);
}
