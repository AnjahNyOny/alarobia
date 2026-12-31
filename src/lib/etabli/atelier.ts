/**
 * L'établi, sans l'écran : ce que le client a composé et chaque geste qu'il peut faire. Fonctions pures.
 *
 * Ce que le client a choisi (couleur, taille, brodé, tressage) est gardé tel quel, même sur un objet qui ne le propose
 * pas : `couleurDe`, `tailleDe`, `estBrode` et `tressageDe` disent ce qui vaut sur l'objet du moment. Revenir à l'objet
 * d'avant rend donc tout, sans rien avoir à remettre en place.
 */
import { CREATIONS, type Calque, type CalqueDessin, type CalqueForme, type CalquePhoto, type CalqueTexte, type CalqueUnivers, type CleCreation, type Creation } from "@/lib/creations/creations";
import { DESSINS, FORMES, TRESSAGES, type CleDessin, type CleForme, type CleTressage } from "@/lib/creations/dessins";
import type { CreationClient } from "@/lib/creations/format";
import type { Face } from "@/lib/creations/faces";
import { IMAGES_CREATIONS } from "@/lib/creations/images";
import type { Boite } from "@/lib/creations/moteur";
import { rapportPhoto, TOUS_OBJETS, type CleToutObjet } from "@/lib/creations/objets";
import { POLICES } from "@/lib/creations/polices";
import { CLES_UNIVERS, enCapitales, limiteTexte, UNIVERS, type CleUnivers } from "@/lib/creations/univers";
import { cleCouleur } from "@/lib/colors";
import { cleanText, COLORS, contrast, graphemes, isColor, MAX_TEXTS_PER_SIDE, MAX_TOTAL_IMAGES, textLength, type ColorKey } from "@/lib/customization";
import { chosenVariant, stockOf } from "@/lib/variant-choice";
import { colorsOf, type VariantOption } from "@/lib/variants";
import { rapportDe, surfaceDe, type ProduitEtabli } from "./produit";
import { corde, echelleDansRond, HAUTEUR_ENCRE, PHOTO_PLEINE, reduits, rentrer, sortDuRond, type Zone } from "./rond";
import { ecartDeForme, LISIBLE, motDuPrenom, motsDeDepart, poseUnivers, seLitSur } from "./univers";

export type Photo = { source: string; pixels: [largeur: number, hauteur: number] };
type Marques = {
  id: number;
  /** « Votre texte », pas encore réécrit : montré, jamais commandé. */
  exemple?: boolean;
  /** Texte d'une idée, avec son « @ », ou premier texte d'un design : il suit « C'est pour qui ? ». */
  suit?: string;
};
export type CalqueAtelier =
  | (CalqueTexte & Marques)
  | (CalqueForme & Marques)
  | (CalqueDessin & Marques)
  | (CalqueUnivers & Marques)
  /** `entiere` et `detouree` : les deux fichiers d'une photo dont on a retiré le fond. */
  | (CalquePhoto & Marques & { pixels: [number, number]; entiere?: Photo; detouree?: Photo });
type Faces = Record<Face, readonly CalqueAtelier[]>;

export type Dessin = {
  produitId: string;
  faces: Faces;
  /** Couleur voulue ; vide : la première de l'objet. */
  couleur: ColorKey | "";
  brode: boolean;
  tressage: CleTressage | null;
  prenom: string;
  /** Dessin d'origine et forme de ses zones, tant qu'on ne fait que changer d'objet : adapter dix fois ne l'use pas. */
  source: { rapports: Record<Face, number>; /** Elles étaient rondes. */ rond?: boolean; faces: Faces } | null;
  /** Le dos ne peut pas suivre sur cet objet : celui auquel on peut revenir, jusqu'à ce que le client choisisse. */
  perdu: string | null;
  /** Face écartée, rendue quand un objet a de nouveau un dos. */
  garde: (Zone & { calques: readonly CalqueAtelier[] }) | null;
  suivant: number;
};

export const ONGLETS = ["idees", "texte", "photo", "dessin", "forme", "tressage", "objet", "taille"] as const;
export type Onglet = (typeof ONGLETS)[number];
/** Onglets d'un genre de calque : on y règle celui qui est choisi. */
const DE_CALQUE: readonly Onglet[] = ["texte", "photo", "dessin", "forme"];
/** L'onglet ouvert règle-t-il le calque choisi ? Il est alors encadré sur l'objet. */
export const regleUnCalque = (e: Etat) => DE_CALQUE.includes(e.onglet) || (e.onglet === "idees" && calqueChoisi(e)?.type === "univers");
/** Onglet où se règle un calque : un design se choisit et s'écrit dans les idées. */
export const ongletDe = ({ type }: Pick<Calque, "type">): Onglet => (type === "univers" ? "idees" : type);
type Pas = { dessin: Dessin; face: Face; choisi: number | null; onglet: Onglet };

export type Etat = Pas & {
  taille: string;
  quantite: number;
  mode: "modifier" | "relire";
  /** On a voulu continuer sans taille. */
  manque: boolean;
  passe: readonly Pas[];
  /** Champ ou geste en cours : il ne compte que pour un retour en arrière. */
  geste: string;
};

export type Contexte = {
  produits: readonly ProduitEtabli[];
  /** Écrit à la place d'un prénom pas encore donné, et texte de départ d'un nouveau texte. */
  prenom: string;
  exemple: string;
};

type Valeurs = Partial<Omit<CalqueTexte, "type"> & Omit<CalquePhoto, "type" | "source" | "decoupe">>;
export type Action =
  | { type: "onglet"; onglet: Onglet }
  | { type: "choisir"; id: number }
  | { type: "ajouterTexte" }
  | { type: "ajouterForme"; forme: CleForme }
  | { type: "ajouterDessin"; dessin: CleDessin }
  | { type: "poserPhoto"; photo: Photo }
  | { type: "detourer"; id: number; /** Fichier détouré, pour ignorer une réponse tardive. */ de: string; photo: Photo }
  | { type: "decouper"; decoupe: CalquePhoto["decoupe"] }
  | { type: "ecrire"; texte: string }
  | { type: "ecrireUnivers"; rang: number; texte: string }
  | { type: "finEcriture" }
  | { type: "modifier"; valeurs: Valeurs; geste?: string }
  | { type: "finGeste" }
  | { type: "remplacer"; id: number; par: readonly CalqueTexte[] }
  | { type: "copier" }
  | { type: "avancer" }
  | { type: "retirer" }
  | { type: "annuler" }
  | { type: "face"; face: Face }
  | { type: "copierDevant" }
  | { type: "broder"; brode: boolean }
  | { type: "tressage"; tressage: CleTressage | null }
  | { type: "couleur"; couleur: ColorKey }
  | { type: "prenom"; prenom: string }
  | { type: "idee"; idee: CleCreation }
  | { type: "univers"; design: CleUnivers }
  | { type: "objet"; produitId: string }
  | { type: "garderDevant" }
  | { type: "dosDevant" }
  | { type: "taille"; taille: string }
  | { type: "quantite"; pas: number }
  | { type: "suite" }
  | { type: "mode"; mode: Etat["mode"] }
  | { type: "vers"; onglet: Onglet }
  | { type: "corriger"; face: Face; id: number }
  | { type: "reprendre"; etat: Etat };

export const MAX_CALQUES = 20;
export const MAX_PIECES = 10;
export const MAX_PRENOM = 16;
const MAX_PAS = 40;
/** Hauteur minimale des lettres, en millimètres : imprimées, puis brodées. */
const LETTRES_MM = [4, 6] as const;
/** Pixels par pouce d'une photo nette. */
const PIXELS_PAR_POUCE = 150;
const NOIR = "#111111";
const BLANC = "#ffffff";

// ---------------------------------------------------------------- Ce qui vaut sur l'objet du moment

const produitDe = (ctx: Contexte, id: string) => ctx.produits.find((p) => p.id === id) ?? ctx.produits[0];
export const produitCourant = (e: Pick<Etat, "dessin">, ctx: Contexte) => produitDe(ctx, e.dessin.produitId);

export const aUnDos = (p: Pick<ProduitEtabli, "objet">) => TOUS_OBJETS[p.objet].dos !== undefined;
export const facesDe = (p: Pick<ProduitEtabli, "objet">): readonly Face[] => (aUnDos(p) ? ["devant", "dos"] : ["devant"]);
/** Peut-on poser un calque ? Un objet seulement tressé n'en prend pas. */
export const prendUnDessin = (p: ProduitEtabli) => p.techniques.impression !== null || p.techniques.broderie !== null;

function couleursEnStock(p: ProduitEtabli): ColorKey[] {
  const suivie = colorsOf(p.cases).length > 0;
  return p.couleurs.filter((c) => !suivie || stockOf(p.cases, { size: "", color: c }) > 0);
}
export function couleurDe(e: Pick<Etat, "dessin">, ctx: Contexte, p = produitCourant(e, ctx)): ColorKey {
  const enStock = couleursEnStock(p);
  const { couleur } = e.dessin;
  return couleur && enStock.includes(couleur) ? couleur : (enStock[0] ?? p.couleurs[0]);
}
/** Couleur à peindre : la photo est déjà blanche, « blanc » ne la teinte pas. */
export const teinte = (couleur: ColorKey): string => (couleur === "blanc" ? BLANC : COLORS[couleur]);

/** Couleur dans laquelle chercher une case de stock ; vide quand le stock n'est pas suivi par couleur. */
const couleurDeCase = (e: Etat, ctx: Contexte, p: ProduitEtabli) => (colorsOf(p.cases).length > 0 ? couleurDe(e, ctx, p) : "");
export const stockDeTaille = (e: Etat, ctx: Contexte, taille: string) => {
  const p = produitCourant(e, ctx);
  return stockOf(p.cases, { size: taille, color: couleurDeCase(e, ctx, p) });
};
/** Taille choisie ; vide si l'objet n'en a pas, ou si elle est épuisée dans cette couleur. */
export function tailleDe(e: Etat, ctx: Contexte): string {
  return produitCourant(e, ctx).tailles.includes(e.taille) && stockDeTaille(e, ctx, e.taille) > 0 ? e.taille : "";
}
export function caseDe(e: Etat, ctx: Contexte): VariantOption | undefined {
  const p = produitCourant(e, ctx);
  return chosenVariant(p.cases, { size: tailleDe(e, ctx), color: couleurDeCase(e, ctx, p) });
}
export function quantiteMax(e: Etat, ctx: Contexte): number {
  const p = produitCourant(e, ctx);
  const stock = p.cases.length === 0 ? p.stock : (caseDe(e, ctx)?.stock ?? stockDeTaille(e, ctx, ""));
  return Math.min(MAX_PIECES, stock);
}
export function estBrode(e: Pick<Etat, "dessin">, ctx: Contexte, p = produitCourant(e, ctx)): boolean {
  return p.techniques.broderie !== null && (e.dessin.brode || p.techniques.impression === null);
}
export const tressageDe = (e: Pick<Etat, "dessin">, ctx: Contexte, p = produitCourant(e, ctx)) => (p.techniques.tressage ? e.dessin.tressage : null);

export function ongletsDe(p: ProduitEtabli, nombreDeProduits: number): Onglet[] {
  const pose = prendUnDessin(p);
  const visible: Record<Onglet, boolean> = {
    idees: ideesPour(p).length > 0 || universPour(p).length > 0,
    texte: p.texteMax > 0,
    photo: p.photos,
    dessin: pose,
    forme: pose,
    tressage: p.techniques.tressage !== null,
    objet: nombreDeProduits > 1 || (p.couleurs.length > 1 && !TOUS_OBJETS[p.objet].fixe),
    taille: true,
  };
  return ONGLETS.filter((o) => visible[o]);
}

/** Hauteur sur largeur de la zone d'une face. */
const rapport = (p: ProduitEtabli, taille: string, face: Face) => rapportDe(p, taille) ?? rapportPhoto(p.objet, face);
const estRond = (p: Pick<ProduitEtabli, "objet">) => TOUS_OBJETS[p.objet].rond === true;
const zone = (p: ProduitEtabli, taille: string, face: Face): Zone => ({ rapport: rapport(p, taille, face), rond: estRond(p) });

/** Zone à personnaliser, en millimètres ; sans mesure du vendeur, une zone de mille de large et `mesuree` à faux. */
export function zoneDe(e: Etat, ctx: Contexte, face: Face): { L: number; H: number; mesuree: boolean } {
  const p = produitCourant(e, ctx);
  const s = surfaceDe(p, tailleDe(e, ctx));
  return s ? { L: s.widthMm, H: s.heightMm, mesuree: true } : { L: 1000, H: 1000 * rapport(p, "", face), mesuree: false };
}

// ---------------------------------------------------------------- Idées

/** Dans l'ordre où l'onglet les montre. Jamais de photo d'exemple. */
const IDEES = ["taxi", "joueur", "dada", "royal", "gateau", "letchi", "equipe", "mariage", "tiako", "nosybe", "papillon", "foot", "maki", "zebu", "orchidee", "harona", "tresse", "tresseb"] as const satisfies readonly CleCreation[];
export type CleIdee = (typeof IDEES)[number];
/** Couleur d'objet sur laquelle l'idée a été pensée. */
const COULEUR_IDEE: Partial<Record<CleCreation, ColorKey>> = { papillon: "indigo", orchidee: "vert" };

/** L'idée tient-elle sur cet objet, quitte à l'imprimer au lieu de la broder ? */
function ideePossible(p: ProduitEtabli, cle: CleCreation): boolean {
  const { calques }: Creation = CREATIONS[cle];
  return calques.length > 0 && prendUnDessin(p) && calques.every((c) => c.type !== "photo" && (c.type !== "texte" || (p.texteMax > 0 && textLength(c.texte) <= p.texteMax)));
}
export const ideesPour = (p: ProduitEtabli): CleIdee[] =>
  IDEES.filter((cle) => {
    const { broderie, tressage }: Creation = CREATIONS[cle];
    return ideePossible(p, cle) && (!broderie || p.techniques.broderie) && (!tressage || p.techniques.tressage);
  });
const estIdee = (cle: string): cle is CleCreation => Object.hasOwn(CREATIONS, cle);

const couper = (texte: string, max: number) => graphemes(texte).slice(0, Math.max(0, max)).join("");
// Une fonction : dans une chaîne de remplacement, « $& » écrit par un visiteur serait interprété.
const avecPrenom = (modele: string, prenom: string, p: ProduitEtabli, ctx: Contexte) => couper(modele.replaceAll("@", () => cleanText(prenom) || ctx.prenom), p.texteMax);

// ---------------------------------------------------------------- Designs « univers »

/** Ce que devient une encre sur l'objet, dans une de ses couleurs. */
const matiereEn = (p: Pick<ProduitEtabli, "objet">, couleur: ColorKey) => MATIERES[p.objet] ?? teinte(couleur);
const couleurOuLire = (p: ProduitEtabli, design: CleUnivers) => couleursEnStock(p).find((c) => seLitSur(design, matiereEn(p, c)));

/** Designs proposés sur un objet : il les imprime et l'une de ses couleurs les laisse lire. D'abord ceux qui ont la forme de la zone. */
export function universPour(p: ProduitEtabli): CleUnivers[] {
  if (!p.techniques.impression || p.texteMax === 0) return [];
  const r = rapport(p, "", "devant");
  return CLES_UNIVERS.filter((design) => couleurOuLire(p, design)).sort((a, b) => ecartDeForme(a, r) - ecartDeForme(b, r));
}

/** Objets portés sur la poitrine : un logo s'y pose côté cœur. */
const PORTES: ReadonlySet<CleToutObjet> = new Set<CleToutObjet>(["tshirt", "tshirtAmple", "tshirtEnfant", "polo", "poloLong", "sweat", "colRond"]);

/** Le design prend la place de ce qu'il y a sur la face, comme une idée. L'autre face ne change pas. */
function appliquerUnivers(e: Etat, ctx: Contexte, design: CleUnivers): Etat {
  const p = produitCourant(e, ctx);
  if (!universPour(p).includes(design)) return e;
  let suite = retenir(e);
  if (!seLitSur(design, matiereDe(suite, ctx))) suite = { ...suite, dessin: { ...suite.dessin, couleur: couleurOuLire(p, design) ?? suite.dessin.couleur } };
  const textes = enCapitales(design, motsDeDepart(design, cleanText(e.dessin.prenom) || ctx.prenom, p.texteMax));
  const place = poseUnivers(design, rapport(p, tailleDe(e, ctx), e.face), e.face === "devant" && PORTES.has(p.objet), estRond(p));
  const [numerotee, [calque]] = numeroter(suite, [{ type: "univers", design, textes, ...place }]);
  const posee = poser(numerotee, [{ ...calque, suit: "@" }]);
  const autre = e.dessin.faces[e.face === "devant" ? "dos" : "devant"];
  return { ...posee, dessin: { ...posee.dessin, brode: e.dessin.brode && autre.length > 0, tressage: null }, choisi: calque.id, onglet: "idees" };
}

// ---------------------------------------------------------------- D'un objet à l'autre

/** Le même dessin dans une zone d'une autre forme, sans changer ses proportions. Dans un rond, il tient entier. */
function adapter<C extends Calque>(calques: readonly C[], { rapport: de, rond: duRond }: Zone, { rapport: vers, rond }: Zone): readonly C[] {
  const pareil = Math.abs(de / vers - 1) < 0.01;
  const k = Math.min(1, vers / de);
  const [fx, fy] = pareil ? [1, 1] : [k, (de * k) / vers];
  const poses = pareil ? calques : etirer(calques, fx, fy);
  // D'un rond à l'autre, le dessin est déjà dans le sien. Une lettre se voit jusqu'à 3 % hors d'une zone rectangulaire (`moteur.ts`).
  return rond && !duRond ? reduits(poses, echelleDansRond(poses, vers, [fx * 1.06, fy * 1.06])) : poses;
}
function etirer<C extends Calque>(calques: readonly C[], fx: number, fy: number): readonly C[] {
  return calques.map((c) => {
    const place = { ...c, x: 50 + (c.x - 50) * fx, y: 50 + (c.y - 50) * fy, taille: c.taille * (c.type === "texte" ? fy : fx) };
    if (place.type === "texte") {
      const angle = Math.abs(place.rotation ?? 0);
      place.largeurMax = (place.largeurMax ?? 98) * (angle > 45 && angle < 135 ? fy : fx);
    }
    return place;
  });
}

/** Zones où une idée se pose telle quelle ; ailleurs, elle garde les proportions du T-shirt. */
const [PLATE, HAUTE] = [0.8, 1.45];
const tientTelleQuelle = (r: number) => r >= PLATE && r <= HAUTE;
/** Proportions de la zone où une idée est posée, pour sa vignette. */
export const rapportIdee = (r: number) => (tientTelleQuelle(r) ? r : rapportPhoto("tshirt"));
/** La boutique montre-t-elle cette création sur cet objet ? Elle est alors dessinée pour sa zone, et s'y pose comme sur l'image. */
const dessineePour = (objet: CleToutObjet, cle: CleCreation) => IMAGES_CREATIONS.some((i) => i.objet === objet && i.creation === cle);
function calquesIdee(p: ProduitEtabli, taille: string, face: Face, cle: CleCreation): readonly Calque[] {
  const { calques }: Creation = CREATIONS[cle];
  const la = zone(p, taille, face);
  return adapter(calques, { rapport: tientTelleQuelle(la.rapport) ? la.rapport : rapportPhoto(dessineePour(p.objet, cle) ? p.objet : "tshirt") }, la);
}

/** Création du devant telle qu'elle serait sur un autre produit, pour la peindre. */
export function vueAdaptee(e: Etat, ctx: Contexte, p: ProduitEtabli): Creation {
  const source = sourceDe(e, ctx);
  const calques = adapter(source.faces.devant.filter((c) => !c.exemple), { rapport: source.rapports.devant, rond: source.rond }, zone(p, "", "devant"));
  return peinture(prendUnDessin(p) ? calques : [], estBrode(e, ctx, p), tressageDe(e, ctx, p));
}

function sourceDe(e: Etat, ctx: Contexte): NonNullable<Dessin["source"]> {
  const p = produitCourant(e, ctx);
  const taille = tailleDe(e, ctx);
  return e.dessin.source ?? { rapports: { devant: rapport(p, taille, "devant"), dos: rapport(p, taille, "dos") }, ...(estRond(p) && { rond: true }), faces: e.dessin.faces };
}

function changerObjet(e: Etat, ctx: Contexte, id: string): Etat {
  const p = produitCourant(e, ctx);
  const q = produitDe(ctx, id);
  if (q.id === p.id) return e;
  const source = sourceDe(e, ctx);
  const [vers, taille] = [{ ...e, dessin: { ...e.dessin, produitId: q.id } }, e.taille];
  const la = tailleDe({ ...vers, taille }, ctx);
  const sur = (face: Face) => adapter(source.faces[face], { rapport: source.rapports[face], rond: source.rond }, zone(q, la, face));
  let { garde } = e.dessin;
  const faces = { devant: sur("devant"), dos: sur("dos") };
  let retour: Dessin["source"] = source;
  if (aUnDos(q)) {
    if (faces.dos.length === 0 && garde) {
      faces.dos = adapter(garde.calques, garde, zone(q, la, "dos"));
      retour = { ...source, rapports: { ...source.rapports, dos: garde.rapport }, faces: { ...source.faces, dos: garde.calques } };
    }
    garde = null;
  }
  const perdu = !aUnDos(q) && faces.dos.length > 0 ? (aUnDos(p) ? p.id : (e.dessin.perdu ?? null)) : null;
  const face = aUnDos(q) ? e.face : "devant";
  const onglets = ongletsDe(q, ctx.produits.length);
  const suite: Etat = {
    ...vers,
    dessin: { ...vers.dessin, faces, source: retour, garde, perdu },
    face,
    choisi: faces[face].some((c) => c.id === e.choisi) ? e.choisi : (faces[face].at(-1)?.id ?? null),
    onglet: onglets.includes(e.onglet) ? e.onglet : onglets[0],
    manque: false,
  };
  return { ...suite, quantite: Math.max(1, Math.min(suite.quantite, quantiteMax(suite, ctx))) };
}

// ---------------------------------------------------------------- Gestes

/** Range l'état d'avant, une seule fois par geste ou champ. */
function retenir(e: Etat, geste = ""): Etat {
  if (geste && e.geste === geste) return e;
  const { dessin, face, choisi, onglet } = e;
  return { ...e, geste, passe: [...e.passe, { dessin, face, choisi, onglet }].slice(-MAX_PAS) };
}

const calquesDe = (e: Etat) => e.dessin.faces[e.face];
export const calqueChoisi = (e: Etat) => calquesDe(e).find((c) => c.id === e.choisi) ?? null;

/** Nouveaux calques d'une face. Le dessin n'est plus celui d'origine : on l'adaptera à partir d'ici. */
const poser = (e: Etat, calques: readonly CalqueAtelier[], face = e.face): Etat => ({ ...e, dessin: { ...e.dessin, faces: { ...e.dessin.faces, [face]: calques }, source: null } });

const changer = (e: Etat, id: number, fait: (c: CalqueAtelier) => CalqueAtelier): Etat => poser(e, calquesDe(e).map((c) => (c.id === id ? fait(c) : c)));

/** Donne un identifiant à des calques sans marque. */
function numeroter(e: Etat, calques: readonly Calque[]): [Etat, CalqueAtelier[]] {
  const { suivant } = e.dessin;
  // Seule `poserPhoto` crée une photo, avec ses pixels.
  return [{ ...e, dessin: { ...e.dessin, suivant: suivant + calques.length } }, calques.map((c, i) => ({ ...c, id: suivant + i }) as CalqueAtelier)];
}

export const nombreDePhotos = (e: Etat) => [...e.dessin.faces.devant, ...e.dessin.faces.dos].filter((c) => c.type === "photo").length;
export function peutAjouter(e: Etat, type: Calque["type"]): boolean {
  const calques = calquesDe(e);
  if (calques.length >= MAX_CALQUES) return false;
  if (type === "texte") return calques.filter((c) => c.type === "texte").length < MAX_TEXTS_PER_SIDE;
  return type !== "photo" || nombreDePhotos(e) < MAX_TOTAL_IMAGES;
}

/** Hauteur la plus dégagée pour un nouveau calque ; `y` d'abord. Un rond se resserre en haut et en bas : on y reste plus près du milieu. */
function degagee(calques: readonly Calque[], y: number, rond: boolean) {
  const vide = (h: number) => Math.min(99, ...calques.map((c) => Math.abs(c.y - h)));
  return [y, 50, ...(rond ? [26, 74, 37, 63] : [20, 80, 34, 66])].reduce((mieux, h) => (vide(h) > vide(mieux) + 4 ? h : mieux));
}

/** `rang` : sa place parmi les calques, du plus bas au plus haut ; au-dessus de tous par défaut. */
function ajouter(e: Etat, calque: Calque & Partial<CalqueAtelier>, rang = calquesDe(e).length): Etat {
  if (!peutAjouter(e, calque.type)) return e;
  const [suite, [nouveau]] = numeroter(retenir(e), [calque]);
  const calques = calquesDe(suite);
  return { ...poser(suite, [...calques.slice(0, rang), nouveau, ...calques.slice(rang)]), choisi: nouveau.id, onglet: ongletDe(calque) };
}
/** À la hauteur la plus dégagée. */
function ajouterAuLarge(e: Etat, ctx: Contexte, calque: Calque & Partial<CalqueAtelier>): Etat {
  const rond = estRond(produitCourant(e, ctx));
  const y = degagee(calquesDe(e), calque.y, rond);
  // Pas plus large que le rond à cette hauteur, quoi qu'on y écrive.
  return ajouter(e, { ...calque, y, ...(rond && calque.type === "texte" && { largeurMax: Math.floor(corde(y, calque.taille * HAUTEUR_ENCRE)) }) });
}

/** `couleur` : celle que le lien demande pour l'objet, au lieu de celle pour laquelle l'idée a été pensée. */
function appliquerIdee(e: Etat, ctx: Contexte, cle: CleCreation, couleur?: ColorKey): Etat {
  const p = produitCourant(e, ctx);
  if (!ideePossible(p, cle)) return e;
  const { broderie, tressage }: Creation = CREATIONS[cle];
  let suite = retenir(e);
  const voulue = couleur ?? COULEUR_IDEE[cle];
  const teintee = voulue ? { ...suite, dessin: { ...suite.dessin, couleur: voulue } } : suite;
  if (voulue && couleurDe(teintee, ctx) === voulue) suite = teintee;
  const matiere = matiereDe(suite, ctx);
  const [numerotee, calques] = numeroter(suite, calquesIdee(p, tailleDe(e, ctx), e.face, cle));
  const poses = calques.map((c): CalqueAtelier => {
    if (c.type !== "texte") return c;
    // Lettres pensées pour un objet d'une autre couleur : elles s'y fondraient.
    const encre = !surUnFond(CREATIONS[cle]) && seFond(c, matiere) && !montreeAinsi(suite, ctx, c) ? encreSur(matiere) : c.couleur;
    return { ...c, couleur: encre, ...(c.texte.includes("@") && { suit: c.texte, texte: avecPrenom(c.texte, e.dessin.prenom, p, ctx) }) };
  });
  const posee = poser(numerotee, poses);
  return {
    ...posee,
    dessin: { ...posee.dessin, brode: broderie === true && p.techniques.broderie !== null, tressage: tressage && p.techniques.tressage ? tressage : null },
    choisi: (poses.find((c) => c.type === "texte") ?? poses[0]).id,
  };
}

/** Ce que l'adresse demande, tel qu'écrit : une valeur inconnue, ou que le produit ne propose pas, est ignorée. */
export function demarrer(ctx: Contexte, produitId: string, { perso = "", idee = "", couleur = "" }: { perso?: string; idee?: string; couleur?: string } = {}): Etat {
  const p = produitDe(ctx, produitId);
  const teintee = isColor(couleur) && couleursEnStock(p).includes(couleur) ? couleur : undefined;
  const vide: Etat = {
    dessin: { produitId: p.id, faces: { devant: [], dos: [] }, couleur: teintee ?? "", brode: false, tressage: null, prenom: couper(cleanText(perso), MAX_PRENOM).trim(), source: null, perdu: null, garde: null, suivant: 1 },
    face: "devant",
    choisi: null,
    onglet: ongletsDe(p, ctx.produits.length)[0],
    taille: "",
    quantite: 1,
    mode: "modifier",
    manque: false,
    passe: [],
    geste: "",
  };
  const voulue = estIdee(idee) && ideePossible(p, idee) ? idee : vide.dessin.prenom && ideePossible(p, "nom") ? "nom" : null;
  const pret = voulue ? { ...appliquerIdee(vide, ctx, voulue, teintee), passe: [] } : vide;
  // La photo d'une idée est un exemple : au client de mettre la sienne.
  return estIdee(idee) && p.photos && aUnePhoto(CREATIONS[idee]) ? { ...pret, onglet: "photo" } : pret;
}

export function reduire(e: Etat, a: Action, ctx: Contexte): Etat {
  const l = calqueChoisi(e);
  switch (a.type) {
    case "reprendre":
      return a.etat;
    case "onglet": {
      const dernier = calquesDe(e).findLast((c) => ongletDe(c) === a.onglet);
      return { ...e, geste: "", onglet: a.onglet, choisi: dernier && !(l && ongletDe(l) === a.onglet) ? dernier.id : e.choisi };
    }
    case "choisir": {
      const vise = calquesDe(e).find((c) => c.id === a.id);
      return vise ? { ...e, geste: "", choisi: vise.id, onglet: ongletDe(vise) } : e;
    }
    case "ajouterTexte": {
      const p = produitCourant(e, ctx);
      const sombre = contrast("#f0378f", matiereDe(e, ctx)) < LISIBLE;
      return ajouterAuLarge(e, ctx, { type: "texte", texte: couper(ctx.exemple, p.texteMax), exemple: true, police: "festival", couleur: sombre ? encreSur(matiereDe(e, ctx)) : "#F0378F", taille: 20, x: 50, y: 50 });
    }
    case "ajouterForme":
      return ajouterAuLarge(e, ctx, { type: "forme", forme: a.forme, couleur: "#F0378F", taille: 34, x: 50, y: 50 });
    case "ajouterDessin":
      return ajouterAuLarge(e, ctx, { type: "dessin", dessin: a.dessin, taille: 38, x: 50, y: 50 });
    case "poserPhoto":
      if (l?.type === "photo") return changer(retenir(e), l.id, (c) => ({ ...c, ...a.photo, decoupe: l.decoupe === "libre" ? "cercle" : l.decoupe, entiere: undefined, detouree: undefined }) as CalqueAtelier);
      // Elle remplit un objet rond : sous les textes et les designs, qu'elle cacherait.
      if (estRond(produitCourant(e, ctx))) return ajouter(e, { type: "photo", ...a.photo, decoupe: "cercle", taille: PHOTO_PLEINE, x: 50, y: 50 }, calquesDe(e).findLastIndex((c) => c.type !== "texte" && c.type !== "univers") + 1);
      return ajouterAuLarge(e, ctx, { type: "photo", ...a.photo, decoupe: "cercle", taille: 64, x: 50, y: 42 });
    case "detourer": {
      const face = (["devant", "dos"] as const).find((f) => e.dessin.faces[f].some((c) => c.id === a.id && c.type === "photo" && c.source === a.de));
      if (!face) return e;
      const detouree = (c: CalqueAtelier): CalqueAtelier => (c.id === a.id && c.type === "photo" ? { ...c, ...a.photo, decoupe: "libre", contour: undefined, entiere: { source: c.source, pixels: c.pixels }, detouree: a.photo } : c);
      return poser(retenir(e), e.dessin.faces[face].map(detouree), face);
    }
    case "decouper": {
      if (l?.type !== "photo" || l.decoupe === a.decoupe) return e;
      const fichier = a.decoupe === "libre" ? l.detouree : l.entiere;
      return changer(retenir(e), l.id, (c) => ({ ...c, ...fichier, decoupe: a.decoupe, ...(a.decoupe === "libre" && { contour: undefined }) }) as CalqueAtelier);
    }
    case "ecrire":
      if (l?.type !== "texte") return e;
      return changer(retenir(e, `texte ${l.id}`), l.id, (c) => ({ ...c, texte: couper(a.texte, produitCourant(e, ctx).texteMax), exemple: undefined, suit: undefined }) as CalqueAtelier);
    case "ecrireUnivers": {
      if (l?.type !== "univers" || a.rang >= l.textes.length) return e;
      const max = limiteTexte(l.design, a.rang, produitCourant(e, ctx).texteMax);
      const textes = enCapitales(l.design, l.textes.map((t, i) => (i === a.rang ? couper(a.texte, max) : t)));
      return changer(retenir(e, `univers ${l.id} ${a.rang}`), l.id, (c) => ({ ...c, textes, ...(a.rang === 0 && { suit: undefined }) }) as CalqueAtelier);
    }
    case "finEcriture": {
      const fini = { ...e, geste: "" };
      if (l?.type !== "texte" || l.exemple || cleanText(l.texte) !== "") return fini;
      const reste = calquesDe(e).filter((c) => c !== l);
      return { ...poser(fini, reste), choisi: reste.at(-1)?.id ?? null, onglet: reste.length ? ongletDe(reste[reste.length - 1]) : e.onglet };
    }
    case "modifier":
      return l ? changer(retenir(e, a.geste), l.id, (c) => ({ ...c, ...a.valeurs }) as CalqueAtelier) : e;
    case "finGeste":
      return e.geste ? { ...e, geste: "" } : e;
    case "remplacer": {
      const [suite, nouveaux] = numeroter(retenir(e), a.par);
      return { ...poser(suite, calquesDe(e).flatMap((c) => (c.id === a.id ? nouveaux : [c]))), choisi: nouveaux[0]?.id ?? null };
    }
    case "copier":
      return l ? ajouter(e, { ...l, x: Math.min(90, l.x + 8), y: Math.min(90, l.y + 8) }) : e;
    case "avancer":
      return l ? poser(retenir(e), [...calquesDe(e).filter((c) => c !== l), l]) : e;
    case "retirer": {
      if (!l) return e;
      const reste = calquesDe(e).filter((c) => c !== l);
      return { ...poser(retenir(e), reste), choisi: reste.at(-1)?.id ?? null };
    }
    case "annuler": {
      const avant = e.passe.at(-1);
      if (!avant) return e;
      const retour = { ...e, ...avant, passe: e.passe.slice(0, -1), geste: "" };
      return { ...retour, quantite: Math.max(1, Math.min(retour.quantite, quantiteMax(retour, ctx))) };
    }
    case "face": {
      const dernier = e.dessin.faces[a.face].at(-1);
      if (a.face === "dos" && !aUnDos(produitCourant(e, ctx))) return e;
      return { ...e, geste: "", face: a.face, choisi: dernier?.id ?? null, onglet: dernier ? ongletDe(dernier) : ongletsDe(produitCourant(e, ctx), ctx.produits.length)[0] };
    }
    case "copierDevant": {
      const restantes = MAX_TOTAL_IMAGES - nombreDePhotos(e);
      let photos = 0;
      const calques = e.dessin.faces.devant.filter((c) => c.type !== "photo" || ++photos <= restantes);
      const [suite, copies] = numeroter(retenir(e), calques);
      return { ...poser(suite, copies, "dos"), choisi: copies.at(-1)?.id ?? null };
    }
    case "broder":
      return a.brode === e.dessin.brode ? e : { ...retenir(e), dessin: { ...e.dessin, brode: a.brode } };
    case "tressage":
      return a.tressage === e.dessin.tressage ? e : { ...retenir(e), dessin: { ...e.dessin, tressage: a.tressage } };
    case "couleur":
      return a.couleur === couleurDe(e, ctx) ? e : { ...retenir(e), dessin: { ...e.dessin, couleur: a.couleur } };
    case "prenom": {
      const p = produitCourant(e, ctx);
      const prenom = couper(a.prenom, MAX_PRENOM);
      const suivre = (c: CalqueAtelier): CalqueAtelier => {
        if (c.type === "texte" && c.suit) return { ...c, texte: avecPrenom(c.suit, prenom, p, ctx) };
        if (c.type !== "univers" || !c.suit) return c;
        return { ...c, textes: enCapitales(c.design, [motDuPrenom(c.design, cleanText(prenom) || ctx.prenom, p.texteMax), ...c.textes.slice(1)]) };
      };
      const suite = retenir(e, "prenom");
      const { faces, source, garde } = suite.dessin;
      const partout = (f: Faces): Faces => ({ devant: f.devant.map(suivre), dos: f.dos.map(suivre) });
      return { ...suite, dessin: { ...suite.dessin, prenom, faces: partout(faces), source: source && { ...source, faces: partout(source.faces) }, garde: garde && { ...garde, calques: garde.calques.map(suivre) } } };
    }
    case "idee":
      return appliquerIdee(e, ctx, a.idee);
    case "univers":
      return appliquerUnivers(e, ctx, a.design);
    case "objet":
      return a.produitId === e.dessin.produitId ? e : changerObjet(retenir(e), ctx, a.produitId);
    case "garderDevant":
    case "dosDevant": {
      if (!e.dessin.perdu) return e;
      const source = sourceDe(e, ctx);
      const [reste, ecartee]: [Face, Face] = a.type === "garderDevant" ? ["devant", "dos"] : ["dos", "devant"];
      const calques = e.dessin.faces[reste];
      return {
        ...retenir(e),
        dessin: {
          ...e.dessin,
          faces: { devant: calques, dos: [] },
          source: { ...source, rapports: { devant: source.rapports[reste], dos: source.rapports.dos }, faces: { devant: source.faces[reste], dos: [] } },
          garde: { rapport: source.rapports[ecartee], ...(source.rond && { rond: true }), calques: source.faces[ecartee] },
          perdu: null,
        },
        choisi: calques.at(-1)?.id ?? null,
      };
    }
    case "taille": {
      const suite = { ...e, geste: "", taille: a.taille, manque: false };
      return tailleDe(suite, ctx) ? { ...suite, quantite: Math.max(1, Math.min(e.quantite, quantiteMax(suite, ctx))) } : e;
    }
    case "quantite":
      return { ...e, quantite: Math.max(1, Math.min(e.quantite + a.pas, quantiteMax(e, ctx))) };
    case "suite": {
      if (e.dessin.perdu) return { ...e, geste: "", onglet: "objet" };
      if (!garnie(e, ctx)) {
        const attend = enAttente(e, ctx);
        return attend ? reduire(e, { type: "corriger", ...attend }, ctx) : e;
      }
      if (produitCourant(e, ctx).tailles.length > 0 && !tailleDe(e, ctx)) return { ...e, geste: "", onglet: "taille", manque: true };
      return { ...e, geste: "", mode: "relire", manque: false };
    }
    case "mode":
      return { ...e, mode: a.mode };
    case "vers":
      return { ...e, mode: "modifier", onglet: a.onglet };
    case "corriger": {
      const vise = e.dessin.faces[a.face].find((c) => c.id === a.id);
      return vise ? { ...e, geste: "", mode: "modifier", face: a.face, choisi: vise.id, onglet: ongletDe(vise) } : e;
    }
  }
}

// ---------------------------------------------------------------- Ce qui part à la commande

const enCouleur = (c: string) => c.toLowerCase();
const mm = (n: number) => Math.round(n * 1000) / 1000;
const entre = (n: number, min: number, max: number) => Math.min(max, Math.max(min, mm(n)));

/** Un calque sans ses marques, dans les bornes du serveur. */
function nu(c: Calque): Calque {
  const place = { taille: entre(c.taille, 1, 300), x: entre(c.x, -50, 150), y: entre(c.y, -50, 150), ...(c.rotation && { rotation: entre(c.rotation, -180, 180) }) };
  const contour = "contour" in c && c.contour ? { contour: enCouleur(c.contour) } : {};
  switch (c.type) {
    case "texte":
      return {
        type: "texte", texte: cleanText(c.texte), police: c.police, couleur: enCouleur(c.couleur), ...place, ...contour,
        ...(contour.contour && c.epaisseur !== undefined && { epaisseur: c.epaisseur }),
        ...(c.arc && { arc: c.arc }),
        ...(c.largeurMax !== undefined && { largeurMax: entre(c.largeurMax, 1, 300) }),
      };
    case "forme":
      return { type: "forme", forme: c.forme, couleur: enCouleur(c.couleur), ...place, ...contour };
    case "dessin":
      return { type: "dessin", dessin: c.dessin, ...(c.couleur && { couleur: enCouleur(c.couleur) }), ...place };
    case "photo":
      return { type: "photo", source: c.source, decoupe: c.decoupe, ...place, ...contour };
    case "univers":
      return { type: "univers", design: c.design, textes: enCapitales(c.design, c.textes.map(cleanText)), ...place };
  }
}

/** Texte montré mais pas encore donné par le client : exemple, prénom à écrire, ou vide. */
const attend = (c: CalqueAtelier, prenom: string) =>
  (c.type === "texte" && (c.exemple === true || cleanText(c.texte) === "")) || (c.type === "univers" && cleanText(c.textes[0] ?? "") === "") || ((c.type === "texte" || c.type === "univers") && c.suit !== undefined && cleanText(prenom) === "");

export function versCreation(e: Etat, ctx: Contexte): CreationClient {
  const p = produitCourant(e, ctx);
  const broderie = estBrode(e, ctx);
  const face = (f: Face) => ({
    calques: prendUnDessin(p) && facesDe(p).includes(f) ? e.dessin.faces[f].filter((c) => !attend(c, e.dessin.prenom)).map(nu) : [],
    broderie,
  });
  // Sans contour, une forme et ses calques ont exactement la forme relue par `lireCreation`.
  return { couleur: couleurDe(e, ctx), tressage: tressageDe(e, ctx), devant: face("devant"), dos: face("dos") } as CreationClient;
}

/** Y a-t-il de quoi commander ? */
export function garnie(e: Etat, ctx: Contexte): boolean {
  const c = versCreation(e, ctx);
  return c.devant.calques.length > 0 || c.dos.calques.length > 0 || c.tressage !== null;
}
/** Premier texte que le client n'a pas encore donné. */
export function enAttente(e: Etat, ctx: Contexte): { face: Face; id: number } | null {
  for (const face of facesDe(produitCourant(e, ctx))) {
    const c = e.dessin.faces[face].find((x) => attend(x, e.dessin.prenom));
    if (c) return { face, id: c.id };
  }
  return null;
}

const adresse = (source: string) => (source.startsWith("perso-") ? `/uploads/${source}` : source);
function peinture(calques: readonly Calque[], broderie: boolean, tressage: CleTressage | null): Creation {
  return { calques: calques.map((c) => { const sans = nu(c); return sans.type === "photo" ? { ...sans, source: adresse(sans.source) } : sans; }), broderie, ...(tressage && { tressage }) };
}
/** Une face comme la scène la montre, textes d'exemple compris. */
export const vueDeFace = (e: Etat, ctx: Contexte, face: Face): Creation => peinture(prendUnDessin(produitCourant(e, ctx)) ? e.dessin.faces[face] : [], estBrode(e, ctx), tressageDe(e, ctx));

// ---------------------------------------------------------------- Alertes

/** Mesure d'un calque dans une zone, celle du moteur : elle dépend des polices, donc du navigateur. */
export type Mesurer = (calque: Calque, L: number, H: number) => Boite;
export type CleRemede = "reduire" | "autrePhoto" | "deuxLignes" | "imprimer" | "agrandir" | "recentrer" | "cerner" | "enNoir" | "enBlanc" | "couleurObjet";
/** `action` absente : c'est à l'écran d'agir (choisir un fichier). */
export type Remede = { cle: CleRemede; valeurs?: Record<string, number>; action?: Action };
export type CleAlerte = "photoPetite" | "photoImprimee" | "designImprime" | "designIllisible" | "texteLong" | "lettresPetites" | "depasse" | "surTressage" | "illisible" | "exemple" | "prenom" | "tropDeSignes" | "refuse";
export type Alerte = {
  cle: CleAlerte;
  /** `mm` : hauteur des lettres au dixième, à écrire dans la langue du client. */
  valeurs: Record<string, number | string>;
  remedes: Remede[];
  /** Simple information : rien à corriger. */
  douce?: true;
  /** Le serveur refuserait la commande. */
  bloquante?: true;
};

const MATIERES: Partial<Record<CleToutObjet, string>> = { portecles: "#e6c79c", magique: "#1b1b1b", portefeuille: "#8a5a3c", cleUsb: "#c99a6b", plaque: "#d9b184" };
const matiereDe = (e: Pick<Etat, "dessin">, ctx: Contexte) => matiereEn(produitCourant(e, ctx), couleurDe(e, ctx));
const encreSur = (matiere: string) => (contrast(NOIR, matiere) > contrast(BLANC, matiere) ? NOIR : BLANC);
/** Lettres qui se perdent dans la matière : ni leur couleur ni leur contour ne s'en détachent. */
const seFond = (c: { couleur: string; contour?: string }, matiere: string) => contrast(c.couleur, matiere) < LISIBLE && !(c.contour && contrast(c.contour, matiere) >= LISIBLE);
const aUnePhoto = (creation: Creation) => creation.calques.some((c) => c.type === "photo");
/** Une forme ou une photo sous les lettres les détache de l'objet. */
const surUnFond = (creation: Creation) => aUnePhoto(creation) || creation.calques.some((c) => c.type === "forme");
/**
 * Lettres que la boutique montre à même cet objet, dans cette couleur : elles s'y lisent, quoi qu'en dise le contraste, qui
 * ne compte que la clarté (du rose sur du jaune).
 */
const montreeAinsi = (e: Pick<Etat, "dessin">, ctx: Contexte, { couleur, contour }: { couleur: string; contour?: string }) => {
  const [objet, fond] = [produitCourant(e, ctx).objet, couleurDe(e, ctx)];
  const encres = (c: { couleur: string; contour?: string }) => `${c.couleur} ${c.contour ?? ""}`.toLowerCase();
  return IMAGES_CREATIONS.some((i) => {
    const creation: Creation = CREATIONS[i.creation];
    return i.objet === objet && cleCouleur(i.couleur ?? BLANC) === fond && !surUnFond(creation) && creation.calques.some((c) => c.type === "texte" && encres(c) === encres({ couleur, contour }));
  });
};
/** Noir ou blanc, le plus lisible sur l'objet : le cadre « Votre dessin se pose ici ». */
export const encreDuFond = (e: Pick<Etat, "dessin">, ctx: Contexte) => encreSur(matiereDe(e, ctx));

/** Pixels utiles d'une photo dans sa largeur : une découpe en forme ne garde que le carré du milieu. */
const pixelsUtiles = (c: Extract<CalqueAtelier, { type: "photo" }>) => (c.decoupe === "libre" ? c.pixels[0] : Math.min(...c.pixels));

function enDeuxLignes(c: CalqueTexte, L: number, H: number, rond: boolean, mesurer: Mesurer): CalqueTexte[] {
  const mots = cleanText(c.texte).split(" ");
  const longueur = (i: number) => Math.max(mots.slice(0, i).join(" ").length, mots.slice(i).join(" ").length);
  const coupe = mots.slice(1).reduce((mieux, _, i) => (longueur(i + 1) < longueur(mieux) ? i + 1 : mieux), 1);
  const lignes = [mots.slice(0, coupe), mots.slice(coupe)].map((m) => ({ ...(nu(c) as CalqueTexte), texte: m.join(" ") }));
  const corps = Math.min(...lignes.map((l) => mesurer(l, L, H).corps ?? 0));
  const ecart = ((corps * 1.15) / H) * 50;
  const posees = lignes.map((l, i) => ({ ...l, taille: (corps / H) * 100, y: c.y + (i ? ecart : -ecart) }));
  if (!rond || !posees.some((l) => sortDuRond(mesurer(l, L, H), L, H, 0))) return posees;
  // Au milieu du rond, et réduites ensemble si elles n'y tiennent pas.
  const boites = posees.map((l) => { const b = mesurer(l, L, H); return { cx: L / 2, cy: H / 2, largeur: b.largeur, hauteur: b.hauteur + (ecart * H) / 50, rotation: b.rotation }; });
  const echelle = Math.min(...boites.map((b) => rentrer(b, L, H).echelle));
  return [...reduits(posees.map((l) => ({ ...l, x: 50, y: l.y - c.y + 50 })), echelle)];
}

/** Ce qui ne va pas sur un calque de la face montrée, et comment le corriger. */
export function alerte(e: Etat, ctx: Contexte, c: CalqueAtelier | null, mesurer: Mesurer, face: Face = e.face): Alerte | null {
  if (!c) return null;
  const p = produitCourant(e, ctx);
  const { L, H, mesuree } = zoneDe(e, ctx, face);
  const brode = estBrode(e, ctx);
  const refus: Alerte = { cle: "refuse", valeurs: { genre: c.type }, remedes: [], bloquante: true };

  if (c.type === "photo") {
    if (!p.photos) return refus;
    if (mesuree) {
      const px = pixelsUtiles(c);
      // La plus grande des tailles vendues ferait foi pour un groupe ; ici, celle qui est choisie.
      const [net, voulu] = [Math.max(1, Math.floor((px / PIXELS_PAR_POUCE) * 2.54)), (L * c.taille) / 1000];
      if (voulu > net + 0.5) {
        const hauteur = c.decoupe !== "libre" && c.pixels[1] < c.pixels[0];
        return { cle: "photoPetite", valeurs: { px, net, voulu: Math.round(voulu), cote: hauteur ? "haut" : "large" }, remedes: [{ cle: "reduire", valeurs: { net }, action: { type: "modifier", valeurs: { taille: (net * 1000) / L } } }, { cle: "autrePhoto" }] };
      }
    }
    return brode ? { cle: "photoImprimee", valeurs: {}, remedes: [], douce: true } : null;
  }
  if (c.type === "univers") {
    if (!p.techniques.impression || p.texteMax === 0) return refus;
    const trop = c.textes.findIndex((t, i) => t !== UNIVERS[c.design].textes[i].exemple && textLength(cleanText(t)) > limiteTexte(c.design, i, p.texteMax));
    if (trop >= 0) return { cle: "tropDeSignes", valeurs: { max: limiteTexte(c.design, trop, p.texteMax) }, remedes: [], bloquante: true };
    // Un tressage ou un dessin dessous change le fond : on ne juge que l'objet nu.
    const nue = !tressageDe(e, ctx) && e.dessin.faces[face][0]?.id === c.id;
    if (nue && !seLitSur(c.design, matiereDe(e, ctx))) {
      const couleur = couleurOuLire(p, c.design);
      return { cle: "designIllisible", valeurs: {}, remedes: couleur ? [{ cle: "couleurObjet", action: { type: "couleur", couleur } }] : [] };
    }
    return brode ? { cle: "designImprime", valeurs: {}, remedes: [], douce: true } : null;
  }
  if (!prendUnDessin(p)) return refus;
  if (c.type !== "texte") return null;
  if (p.texteMax === 0) return refus;
  const mot = cleanText(c.texte);
  if (!mot) return null;
  if (textLength(mot) > p.texteMax) return { cle: "tropDeSignes", valeurs: { max: p.texteMax }, remedes: [], bloquante: true };

  const b = mesurer(c, L, H);
  const rond = estRond(p);
  const plusieurs = mot.includes(" ") && calquesTexte(e, face) < MAX_TEXTS_PER_SIDE && e.dessin.faces[face].length < MAX_CALQUES;
  if (mesuree && b.corps !== undefined) {
    const [hauteur, voulue] = [b.corps * 0.7, ((H * c.taille) / 100) * 0.7];
    const min = LETTRES_MM[brode ? 1 : 0];
    if (hauteur < min) {
      const long = hauteur < voulue * 0.97;
      const remedes: Remede[] = [];
      if (long && plusieurs) remedes.push({ cle: "deuxLignes", action: { type: "remplacer", id: c.id, par: enDeuxLignes(c, L, H, rond, mesurer) } });
      if (brode && hauteur >= LETTRES_MM[0] && p.techniques.impression) remedes.push({ cle: "imprimer", action: { type: "broder", brode: false } });
      if (!long) remedes.push({ cle: "agrandir", action: { type: "modifier", valeurs: { taille: Math.ceil(((min * 1.1) / 0.7 / H) * 100) } } });
      return { cle: long ? "texteLong" : "lettresPetites", valeurs: { mm: Math.round(hauteur * 10) / 10, min, fait: brode ? "brode" : "imprime", court: long && !mot.includes(" ") ? "oui" : "non" }, remedes };
    }
  }
  if (rond && sortDuRond(b, L, H)) {
    const { y, echelle } = rentrer(b, L, H);
    // Un texte déjà réduit à sa place ne rétrécit qu'avec elle.
    const serre = b.corps !== undefined && b.corps < (H * c.taille) / 100;
    const moins = echelle === 1 ? {} : serre ? { largeurMax: (c.largeurMax ?? 98) * echelle } : { taille: c.taille * echelle };
    return { cle: "depasse", valeurs: {}, remedes: [{ cle: "recentrer", action: { type: "modifier", valeurs: { x: 50, y, ...moins } } }] };
  }
  const angle = (b.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  const [dx, dy] = [(b.largeur * cos + b.hauteur * sin) / 2, (b.largeur * sin + b.hauteur * cos) / 2];
  if (!rond && (b.cx - dx < -L * 0.04 || b.cx + dx > L * 1.04 || b.cy - dy < -H * 0.04 || b.cy + dy > H * 1.04))
    return { cle: "depasse", valeurs: {}, remedes: [{ cle: "recentrer", action: { type: "modifier", valeurs: { x: 50, y: Math.max(12, Math.min(88, c.y)) } } }] };

  // Une forme, un dessin ou une photo sous le texte le détache de l'objet.
  const dessous = e.dessin.faces[face].slice(0, e.dessin.faces[face].findIndex((x) => x.id === c.id));
  const porte = dessous.some((x) => {
    if (x.type === "texte") return false;
    const q = mesurer(x, L, H);
    return Math.abs(q.cx - b.cx) < q.largeur / 2 && Math.abs(q.cy - b.cy) < q.hauteur / 2;
  });
  if (porte) return null;
  if (tressageDe(e, ctx)) {
    if (c.contour && contrast(c.contour, c.couleur) >= LISIBLE) return null;
    return { cle: "surTressage", valeurs: {}, remedes: [{ cle: "cerner", action: { type: "modifier", valeurs: { contour: encreSur(c.couleur), epaisseur: 22 } } }] };
  }
  const matiere = matiereDe(e, ctx);
  if (!seFond(c, matiere) || montreeAinsi(e, ctx, c)) return null;
  const encre = encreSur(matiere);
  return { cle: "illisible", valeurs: {}, remedes: [{ cle: encre === NOIR ? "enNoir" : "enBlanc", action: { type: "modifier", valeurs: { couleur: encre } } }] };
}
const calquesTexte = (e: Etat, face: Face) => e.dessin.faces[face].filter((c) => c.type === "texte").length;

export type Souci = { face: Face; id: number; alerte: Alerte };
/** Tout ce qui reste à revoir avant de commander, une ligne par calque. */
export function soucis(e: Etat, ctx: Contexte, mesurer: Mesurer): Souci[] {
  return facesDe(produitCourant(e, ctx)).flatMap((face) =>
    e.dessin.faces[face].flatMap((c) => {
      const cle = c.exemple ? "exemple" : attend(c, e.dessin.prenom) ? "prenom" : null;
      const trouvee: Alerte | null = cle ? { cle, valeurs: {}, remedes: [] } : alerte(e, ctx, c, mesurer, face);
      return trouvee && !trouvee.douce ? [{ face, id: c.id, alerte: trouvee }] : [];
    }),
  );
}

// ---------------------------------------------------------------- Reprise d'une création du panier

export type Reprise = { creation: CreationClient; taille: string; quantite: number };
/** `pixels` : dimensions réelles de chaque photo, que la création ne garde pas. */
export function reprendreCreation(ctx: Contexte, produitId: string, { creation, taille, quantite }: Reprise, pixels: Readonly<Record<string, [number, number]>>): Etat {
  const vide = demarrer(ctx, produitId);
  const [avecDevant, devant] = numeroter(vide, creation.devant.calques);
  const [e, dos] = numeroter(avecDevant, creation.dos.calques);
  const mesurees = (calques: CalqueAtelier[]) => calques.map((c): CalqueAtelier => (c.type === "photo" ? { ...c, pixels: pixels[c.source] ?? [0, 0] } : c));
  const faces = { devant: mesurees(devant), dos: mesurees(dos) };
  const face: Face = faces.devant.length === 0 && faces.dos.length > 0 ? "dos" : "devant";
  const dernier = faces[face].at(-1);
  return {
    ...e,
    dessin: { ...e.dessin, faces, couleur: isColor(creation.couleur) ? creation.couleur : "", brode: creation.devant.broderie || creation.dos.broderie, tressage: creation.tressage },
    face,
    choisi: dernier?.id ?? null,
    onglet: dernier ? ongletDe(dernier) : (creation.tressage ? "tressage" : e.onglet),
    taille,
    quantite: Math.max(1, Math.min(MAX_PIECES, quantite)),
  };
}

// ---------------------------------------------------------------- Brouillon

const TABLES = { texte: ["police", POLICES], forme: ["forme", FORMES], dessin: ["dessin", DESSINS] } as const;
const fini = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const objet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function calqueValable(c: unknown): boolean {
  if (!objet(c) || ![c.id, c.x, c.y, c.taille].every(fini)) return false;
  if (c.type === "photo") return typeof c.source === "string" && Array.isArray(c.pixels) && c.pixels.length === 2 && c.pixels.every(fini) && typeof c.decoupe === "string" && (c.decoupe === "libre" || Object.hasOwn(FORMES, c.decoupe));
  if (c.type === "univers") return Object.hasOwn(UNIVERS, String(c.design)) && Array.isArray(c.textes) && c.textes.length === UNIVERS[c.design as CleUnivers].textes.length && c.textes.every((t) => typeof t === "string");
  if (c.type !== "texte" && c.type !== "forme" && c.type !== "dessin") return false;
  const [champ, table] = TABLES[c.type];
  return Object.hasOwn(table, String(c[champ])) && (c.type !== "texte" || typeof c.texte === "string") && (c.type === "dessin" || typeof c.couleur === "string");
}
const facesValables = (f: unknown) => objet(f) && [f.devant, f.dos].every((l) => Array.isArray(l) && l.every(calqueValable));

/** Relit un brouillon gardé par le navigateur ; null s'il ne correspond plus à ce que le site connaît. */
export function relireEtat(brut: unknown, ctx: Contexte): Etat | null {
  if (!objet(brut) || !objet(brut.dessin)) return null;
  const d = brut.dessin as unknown as Dessin;
  if (!ctx.produits.some((p) => p.id === d.produitId) || !facesValables(d.faces) || !fini(d.suivant)) return null;
  const valable: Dessin = {
    produitId: d.produitId,
    faces: d.faces,
    couleur: isColor(d.couleur) ? d.couleur : "",
    brode: d.brode === true,
    tressage: d.tressage && Object.hasOwn(TRESSAGES, d.tressage) ? d.tressage : null,
    prenom: typeof d.prenom === "string" ? d.prenom : "",
    source: objet(d.source) && objet(d.source.rapports) && fini(d.source.rapports.devant) && fini(d.source.rapports.dos) && facesValables(d.source.faces) ? d.source : null,
    perdu: typeof d.perdu === "string" && ctx.produits.some((p) => p.id === d.perdu) ? d.perdu : null,
    garde: objet(d.garde) && fini(d.garde.rapport) && Array.isArray(d.garde.calques) && d.garde.calques.every(calqueValable) ? d.garde : null,
    suivant: d.suivant,
  };
  const e = brut as unknown as Etat;
  const depart = demarrer(ctx, d.produitId);
  const face = e.face === "dos" && aUnDos(produitDe(ctx, d.produitId)) ? "dos" : "devant";
  return {
    ...depart,
    dessin: valable,
    face,
    choisi: valable.faces[face].some((c) => c.id === e.choisi) ? e.choisi : null,
    onglet: ONGLETS.includes(e.onglet) ? e.onglet : depart.onglet,
    taille: typeof e.taille === "string" ? e.taille : "",
    quantite: fini(e.quantite) ? Math.max(1, Math.min(MAX_PIECES, Math.trunc(e.quantite))) : 1,
  };
}
