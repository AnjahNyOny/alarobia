import { z } from "zod";
import { CUSTOM_FILE, HEX_COLOR, MAX_TEXTS_PER_SIDE, MAX_TOTAL_IMAGES, cleanText, isColor, textLength } from "@/lib/customization";
import type { Technique } from "@/lib/techniques";
import { DESSINS, FORMES, TRESSAGES, type CleDessin, type CleForme, type CleTressage } from "./dessins";
import { FACES, nombreDePhotos, techniquesEmployees } from "./faces";
import { POLICES, type ClePolice } from "./polices";
import { enCapitales, limiteTexte, UNIVERS, type CleUnivers } from "./univers";

export * from "./faces";

/**
 * Création d'un client telle qu'elle est enregistrée : `Customization.data` (avec `format` à 2), puis figée dans la ligne
 * de commande. Chaque face est une `Creation` que le moteur sait peindre, à deux différences près : le tressage couvre
 * tout l'objet, il est donc rangé une seule fois, et la source d'une photo est le nom de fichier donné par le serveur
 * (`perso-…`), jamais une adresse.
 *
 * Le navigateur envoie cet objet, le serveur le relit toujours avec `lireCreation` avant de l'enregistrer.
 */
export const FORMAT_CREATION = 2;

/** Calques d'une face, tous genres confondus. */
export const MAX_CALQUES = 20;

const cle = <K extends string>(table: Record<K, unknown>) => z.enum(Object.keys(table) as [K, ...K[]]);
const teinte = z.string().regex(HEX_COLOR).transform((v) => v.toLowerCase());
// Un calque peut dépasser un peu de la zone d'impression : elle le rogne.
const place = { x: z.number().min(-50).max(150), y: z.number().min(-50).max(150), rotation: z.number().min(-180).max(180).optional() };
const taille = z.number().min(1).max(300);

const calque = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("texte"),
    texte: z.string().max(400).transform(cleanText),
    police: cle<ClePolice>(POLICES),
    couleur: teinte,
    taille,
    largeurMax: z.number().min(1).max(300).optional(),
    arc: z.number().min(-100).max(100).optional(),
    contour: teinte.optional(),
    epaisseur: z.number().min(0).max(100).optional(),
    ...place,
  }),
  z.object({ type: z.literal("forme"), forme: cle<CleForme>(FORMES), couleur: teinte, contour: teinte.optional(), taille, ...place }),
  z.object({ type: z.literal("dessin"), dessin: cle<CleDessin>(DESSINS), couleur: teinte.optional(), taille, ...place }),
  z.object({ type: z.literal("photo"), source: z.string().regex(CUSTOM_FILE), decoupe: z.union([cle<CleForme>(FORMES), z.literal("libre")]), contour: teinte.optional(), taille, ...place }),
  z.object({ type: z.literal("univers"), design: cle<CleUnivers>(UNIVERS), textes: z.array(z.string().max(400).transform(cleanText)).max(10), taille, ...place }),
]);

const face = z.object({ calques: z.array(calque).max(MAX_CALQUES), broderie: z.boolean().default(false) });

const creation = z.object({
  /** Couleur de l'objet : une clé de `COLORS`. Avec un stock par couleur, c'est celle de la case choisie. */
  couleur: z.string().refine(isColor),
  tressage: cle<CleTressage>(TRESSAGES).nullable().default(null),
  devant: face,
  dos: face,
});
export type CreationClient = z.output<typeof creation>;

/** Ce que le vendeur autorise sur l'objet. */
export type ReglagesCreation = {
  techniques: Record<Technique, unknown>;
  /** Longueur maximale d'un texte ; 0 : pas de texte. */
  texteMax: number;
  photos: boolean;
};
export type ErreurCreation = "illisible" | "vide" | "technique" | "texte" | "texteTropLong" | "photo" | "tropDeTextes" | "tropDePhotos";

type CalqueUnivers = Extract<CreationClient["devant"]["calques"][number], { type: "univers" }>;
/** Un design contre sa description et le produit. Les mots du dessin d'origine passent toujours, même plus longs que la limite du produit. */
function erreurUnivers({ design, textes }: CalqueUnivers, texteMax: number): ErreurCreation | null {
  const d = UNIVERS[design];
  if (textes.length !== d.textes.length) return "illisible";
  return textes.some((t, i) => t !== d.textes[i].exemple && textLength(t) > limiteTexte(design, i, texteMax)) ? "texteTropLong" : null;
}

/** Relit une création reçue du navigateur contre les réglages du produit. Les textes vides sont retirés. */
export function lireCreation(brut: unknown, reglages: ReglagesCreation): { ok: true; creation: CreationClient } | { ok: false; erreur: ErreurCreation } {
  const lue = creation.safeParse(brut);
  if (!lue.success) return { ok: false, erreur: "illisible" };
  const c = lue.data;
  for (const nom of FACES) {
    c[nom].calques = c[nom].calques.filter((x) => x.type !== "texte" || x.texte !== "");
    const textes = c[nom].calques.flatMap((x) => (x.type === "texte" ? [x.texte] : []));
    if (textes.length > 0 && reglages.texteMax === 0) return { ok: false, erreur: "texte" };
    if (textes.length > MAX_TEXTS_PER_SIDE) return { ok: false, erreur: "tropDeTextes" };
    if (textes.some((t) => textLength(t) > reglages.texteMax)) return { ok: false, erreur: "texteTropLong" };
    for (const x of c[nom].calques) {
      if (x.type !== "univers") continue;
      if (reglages.texteMax === 0) return { ok: false, erreur: "texte" };
      // Une commande relue (`commande.ts`, sans limite) garde ses mots exacts, même si le dessin a changé depuis.
      if (!Number.isFinite(reglages.texteMax)) continue;
      const erreur = erreurUnivers(x, reglages.texteMax);
      if (erreur) return { ok: false, erreur };
      x.textes = enCapitales(x.design, x.textes);
    }
  }
  const photos = nombreDePhotos(c);
  if (photos > 0 && !reglages.photos) return { ok: false, erreur: "photo" };
  if (photos > MAX_TOTAL_IMAGES) return { ok: false, erreur: "tropDePhotos" };
  const employees = techniquesEmployees(c);
  if (employees.length === 0) return { ok: false, erreur: "vide" };
  if (employees.some((t) => !reglages.techniques[t])) return { ok: false, erreur: "technique" };
  return { ok: true, creation: c };
}
