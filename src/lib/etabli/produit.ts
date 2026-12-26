/**
 * Un produit tel que L'établi le voit : ce que le vendeur autorise, ses prix et son stock. Même calcul dans le
 * navigateur (l'écran) et sur le serveur (panier, commande). Fonctions pures.
 */
import { objetDuModele, type CleToutObjet } from "@/lib/creations/objets";
import type { ReglagesCreation } from "@/lib/creations/format";
import { isColor, MAX_TEXT, type ColorKey } from "@/lib/customization";
import { printAreaFor, type PrintAreaRow } from "@/lib/print-areas";
import { techniquesOf, type TechniqueFields, type Techniques } from "@/lib/techniques";
import { colorsOf, sizesOf, type VariantOption } from "@/lib/variants";

/** Colonnes de `Product` lues ici, avec ses cases de stock et ses surfaces. */
export type LigneProduit = TechniqueFields & {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  stock: number;
  customTemplate: string;
  customColors: string;
  customTextMax: number;
  customImage: boolean;
  customImageSurchargeCents: number;
  variants: VariantOption[];
  printAreas: PrintAreaRow[];
};

export type ProduitEtabli = ReglagesCreation & {
  id: string;
  slug: string;
  nom: string;
  objet: CleToutObjet;
  priceCents: number;
  /** Stock total ; avec des cases, celui de la case choisie fait foi. */
  stock: number;
  /** Couleurs proposées, jamais vide : celles du stock quand il est suivi par couleur, sinon celles du vendeur. */
  couleurs: ColorKey[];
  /** Tailles proposées, vide pour un objet sans taille. */
  tailles: string[];
  cases: VariantOption[];
  /** Surfaces imprimables saisies par le vendeur ; vide : pas encore mesurées. */
  surfaces: PrintAreaRow[];
  techniques: Techniques;
  /** Supplément par photo au-delà de la première. */
  photoCents: number;
};

/** Null si le produit ne se personnalise pas : pas de gabarit, ou aucune technique proposée. */
export function produitEtabli(p: LigneProduit): ProduitEtabli | null {
  const duStock = colorsOf(p.variants);
  const duVendeur = [...new Set(p.customColors.split(",").map((c) => c.trim()))].filter(isColor);
  const couleurs: ColorKey[] = duStock.length ? duStock : duVendeur.length ? duVendeur : ["blanc"];
  const objet = objetDuModele(p.customTemplate, couleurs);
  if (!objet) return null;
  const tailles = sizesOf(p.variants);
  const techniques = techniquesOf(p);
  // Le prix d'une broderie dépend de sa surface : sans les mesures de chaque taille, on ne peut pas la vendre.
  const mesuree = (tailles.length ? tailles : [""]).every((taille) => printAreaFor(p.printAreas, taille));
  if (!mesuree) techniques.broderie = null;
  if (!techniques.impression && !techniques.broderie && !techniques.tressage) return null;
  // Sans impression, une photo n'a nulle part où aller : elle ne se brode pas.
  const photos = p.customImage && techniques.impression !== null;
  const pose = techniques.impression !== null || techniques.broderie !== null;
  return {
    id: p.id,
    slug: p.slug,
    nom: p.name,
    objet,
    priceCents: p.priceCents,
    stock: p.stock,
    couleurs,
    tailles,
    cases: p.variants.map(({ id, label, color, stock }) => ({ id, label, color, stock })),
    surfaces: p.printAreas.map(({ label, widthMm, heightMm }) => ({ label, widthMm, heightMm })),
    techniques,
    texteMax: pose ? Math.min(Math.max(Math.trunc(p.customTextMax) || 0, 0), MAX_TEXT) : 0,
    photos,
    photoCents: Math.max(p.customImageSurchargeCents, 0),
  };
}

/** Surface d'une taille, en millimètres ; null si le vendeur ne l'a pas mesurée. Sans taille choisie : la première. */
export const surfaceDe = (p: Pick<ProduitEtabli, "surfaces" | "tailles">, taille: string) => printAreaFor(p.surfaces, taille || (p.tailles[0] ?? ""));

/** Hauteur sur largeur de la surface, à donner au moteur (`Demande.rapport`). */
export function rapportDe(p: Pick<ProduitEtabli, "surfaces" | "tailles">, taille: string): number | undefined {
  const s = surfaceDe(p, taille);
  return s ? s.heightMm / s.widthMm : undefined;
}
