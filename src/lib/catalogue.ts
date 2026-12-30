import type { CleCreation } from "./creations/creations";
import type { CleObjet } from "./creations/objets";
import type { Template } from "./customization";
import { prixCreation, produitsParObjet, type ProduitPersonnalisable } from "./home";

/** Le catalogue (/products) : ce que montre la vitrine, et quand elle laisse la place à la liste. Lu par le serveur seulement. */

export const GROUPES = ["porter", "maison", "bebe", "petits"] as const;
export type Groupe = (typeof GROUPES)[number];

/** Puce de filtre de chaque gabarit. `Record` : un nouveau gabarit doit choisir la sienne. */
const GROUPE_DU_GABARIT: Record<Template, Groupe> = {
  tshirt: "porter",
  short: "porter",
  hoodie: "porter",
  polo: "porter",
  cap: "porter",
  totebag: "porter",
  drawstring: "porter",
  backpack: "porter",
  loosetshirt: "porter",
  crewneck: "porter",
  buckethat: "porter",
  beanie: "porter",
  kidstshirt: "porter",
  longpolo: "porter",
  mug: "maison",
  bottle: "maison",
  cushion: "maison",
  apron: "maison",
  candle: "maison",
  frame: "maison",
  tumbler: "maison",
  poster: "maison",
  blanket: "maison",
  coaster: "maison",
  deskmat: "maison",
  babybody: "bebe",
  phonecase: "petits",
  keychain: "petits",
  notebook: "petits",
  mousepad: "petits",
  wallet: "petits",
  usb: "petits",
  pouch: "petits",
  badge: "petits",
};

export const groupeDe = (gabarit: string): Groupe => (Object.hasOwn(GROUPE_DU_GABARIT, gabarit) ? GROUPE_DU_GABARIT[gabarit as Template] : "petits");

export type ParamsCatalogue = { q?: string; category?: string; sort?: string; min?: string; max?: string; stock?: string; sale?: string; page?: string };

/** Aucune recherche, aucun rayon, filtre, tri ni numéro de page : la vitrine. Sinon, la liste. */
export const estVitrine = ({ q, category, sort, min, max, stock, sale, page }: ParamsCatalogue) =>
  !(q?.trim() || category || sort || min || max || stock || sale || Number.parseInt(page ?? "1") > 1);

type Modele = { objet: CleObjet; creation: CleCreation; couleur?: string; /** Largeur sur la maquette, dans une colonne de 330 px. */ largeur: number };

export const COLONNE = 330;

/** La création montrée sur chaque objet, dans l'ordre de la maquette. */
export const CREATIONS_BOUTIQUE: readonly Modele[] = [
  { objet: "tshirt", creation: "taxi", largeur: 310 },
  { objet: "tasse", creation: "photo", largeur: 230 },
  { objet: "tote", creation: "letchi", largeur: 205 },
  { objet: "coussin", creation: "tresse", largeur: 290 },
  { objet: "casquette", creation: "royal", couleur: "#FFC933", largeur: 250 },
  { objet: "gourde", creation: "debout2", couleur: "#FFD0E4", largeur: 98 },
  { objet: "body", creation: "maki", largeur: 250 },
  { objet: "coque", creation: "papillon", couleur: "#1F2547", largeur: 138 },
  { objet: "portecles", creation: "cle", largeur: 220 },
  { objet: "magique", creation: "tiako", largeur: 230 },
];

export const OCCASIONS = [
  { cle: "naissance", objet: "body", creation: "letchi", fond: "bg-bleu text-white" },
  { cle: "mariage", objet: "coussin", creation: "mariage", fond: "bg-rose" },
  { cle: "equipe", objet: "tshirt", creation: "equipe", fond: "bg-jaune" },
  { cle: "anniversaire", objet: "tshirt", creation: "gateau", fond: "bg-vert text-white" },
] as const satisfies readonly { cle: string; objet: CleObjet; creation: CleCreation; fond: string }[];

export type CarteVitrine<P> = {
  produit: P;
  /** Création montrée ; sans elle, la photo du catalogue. */
  modele?: Modele;
  /** Prix avec une création sur une face. */
  prixCents: number;
  groupe: Groupe;
  epuise: boolean;
};

/** Les produits personnalisables, chacun une fois : ceux qui montrent une création, les autres, puis les épuisés. */
export function rangerVitrine<P extends ProduitPersonnalisable>(produits: readonly P[]): CarteVitrine<P>[] {
  const parObjet = produitsParObjet(produits);
  const montres = CREATIONS_BOUTIQUE.flatMap((modele) => {
    const produit = parObjet[modele.objet];
    return produit ? [{ produit, modele, prixCents: prixCreation(produit, modele.objet, modele.creation), groupe: groupeDe(produit.customTemplate), epuise: false }] : [];
  });
  const dejaMontres = new Set(montres.map((c) => c.produit.id));
  const autres = produits
    .filter((p) => p.customTemplate && !dejaMontres.has(p.id))
    .map((produit) => ({
      produit,
      prixCents: produit.priceCents + Math.max(produit.customSurchargeCents, 0),
      groupe: groupeDe(produit.customTemplate),
      epuise: produit.stock <= 0,
    }))
    .sort(
      (a, b) =>
        Number(a.epuise) - Number(b.epuise) ||
        Number(b.produit.featured) - Number(a.produit.featured) ||
        b.produit.createdAt.getTime() - a.produit.createdAt.getTime() ||
        b.produit.priceCents - a.produit.priceCents ||
        (a.produit.id < b.produit.id ? -1 : 1),
    );
  return [...montres, ...autres];
}
