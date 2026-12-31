import type { CleCreation } from "./creations/creations";
import type { CleObjet, CleToutObjet } from "./creations/objets";
import type { Template } from "./customization";
import { enVitrine, produitsParObjet, type Modele, type ProduitPersonnalisable } from "./home";
import { produitEtabli } from "./etabli/produit";
import { montrable, montrableOuAutre, type Montre } from "./vitrine";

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

type EnColonne = { /** Largeur sur la maquette, dans une colonne de 330 px. */ largeur: number };

export const COLONNE = 330;

/** La création montrée sur chaque objet, dans l'ordre de la maquette. */
export const CREATIONS_BOUTIQUE: readonly (Modele & EnColonne)[] = [
  { objet: "tshirt", creation: "taxi", largeur: 310 },
  { objet: "tasse", creation: "joueur", largeur: 230 },
  { objet: "tote", creation: "letchi", largeur: 205 },
  { objet: "coussin", creation: "tresse", largeur: 290 },
  { objet: "casquette", creation: "royal", couleur: "#FFC933", largeur: 250 },
  { objet: "gourde", creation: "debout2", couleur: "#FFD0E4", largeur: 98 },
  { objet: "body", creation: "maki", largeur: 250 },
  { objet: "coque", creation: "papillon", couleur: "#1F2547", largeur: 138 },
  { objet: "portecles", creation: "cle", largeur: 220 },
  { objet: "magique", creation: "tiako", largeur: 230 },
];

/**
 * La création des objets que la maquette ne montre pas. La tasse et le T-shirt y sont pour un second produit du même
 * gabarit (un coffret de mugs) : il prend un autre dessin que le premier.
 */
export const CREATIONS_AUTRES: Partial<Record<CleToutObjet, Omit<Modele, "objet"> & EnColonne>> = {
  tasse: { creation: "tiako", largeur: 230 },
  tshirt: { creation: "nosybe", largeur: 310 },
  tshirtAmple: { creation: "nosybe", largeur: 310 },
  tshirtEnfant: { creation: "maki", largeur: 270 },
  polo: { creation: "foot", largeur: 270 },
  poloLong: { creation: "royal", largeur: 260 },
  sweat: { creation: "equipe", largeur: 290 },
  colRond: { creation: "dada", largeur: 290 },
  short: { creation: "royal", largeur: 260 },
  bob: { creation: "royal", largeur: 260 },
  bonnet: { creation: "nom", largeur: 220 },
  sacCordons: { creation: "joueur", largeur: 250 },
  sacDos: { creation: "harona", largeur: 190 },
  tablier: { creation: "letchi", largeur: 195 },
  gobelet: { creation: "debout2", largeur: 130 },
  bougie: { creation: "letchi", largeur: 185 },
  plaque: { creation: "mariage", largeur: 200 },
  affiche: { creation: "taxi", largeur: 210 },
  plaid: { creation: "letchi", largeur: 215 },
  sousVerre: { creation: "nom", largeur: 200 },
  badge: { creation: "nom", largeur: 160 },
  carnet: { creation: "joueur", largeur: 185 },
  trousse: { creation: "letchi", largeur: 250 },
  tapis: { creation: "tiako", largeur: 250 },
  tapisBureau: { creation: "nom", largeur: 300 },
  portefeuille: { creation: "royal", largeur: 230 },
  cleUsb: { creation: "cle", largeur: 230 },
};

/** Ce que montre un produit absent de la maquette ; rien s'il ne peut pas rendre la création prévue. */
function autreModele(produit: ProduitPersonnalisable): (Montre<CleToutObjet> & EnColonne) | undefined {
  const objet = produitEtabli(produit)?.objet;
  const prevu = objet && CREATIONS_AUTRES[objet];
  const montre = prevu && montrable(produit, { objet, ...prevu });
  return montre ? { ...montre, largeur: prevu.largeur } : undefined;
}

export const OCCASIONS = [
  { cle: "naissance", objet: "body", creation: "letchi", fond: "bg-bleu text-white" },
  { cle: "mariage", objet: "coussin", creation: "mariage", fond: "bg-rose" },
  { cle: "equipe", objet: "tshirt", creation: "equipe", fond: "bg-jaune" },
  { cle: "anniversaire", objet: "tshirt", creation: "gateau", fond: "bg-vert text-white" },
] as const satisfies readonly { cle: string; objet: CleObjet; creation: CleCreation; fond: string }[];

export type CarteVitrine<P> = {
  produit: P;
  /** Création montrée, telle que ce produit la rend ; sans elle, la photo du catalogue. */
  modele?: Montre<CleToutObjet> & EnColonne;
  /** Prix avec une création sur une face. */
  prixCents: number;
  groupe: Groupe;
  epuise: boolean;
};

/** Les produits personnalisables, chacun une fois : ceux qui montrent une création, les autres, puis les épuisés. */
export function rangerVitrine<P extends ProduitPersonnalisable>(produits: readonly P[]): CarteVitrine<P>[] {
  const montres = enVitrine(produitsParObjet(produits), CREATIONS_BOUTIQUE, montrableOuAutre).map(({ produit, ...modele }) => ({
    produit,
    modele,
    prixCents: modele.prixCents,
    groupe: groupeDe(produit.customTemplate),
    epuise: false,
  }));
  const dejaMontres = new Set(montres.map((c) => c.produit.id));
  const autres = produits
    .filter((p) => p.customTemplate && !dejaMontres.has(p.id))
    .map((produit) => {
      const epuise = produit.stock <= 0;
      const modele = epuise ? undefined : autreModele(produit);
      return {
        produit,
        ...(modele && { modele }),
        prixCents: modele?.prixCents ?? produit.priceCents + Math.max(produit.customSurchargeCents, 0),
        groupe: groupeDe(produit.customTemplate),
        epuise,
      };
    })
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
