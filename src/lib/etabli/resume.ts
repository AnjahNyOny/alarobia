/**
 * Résumé d'une création, montré sous le nom d'un article : panier, commande, e-mails. Rien d'autre que des types n'est
 * importé : le tiroir du panier, présent sur toutes les pages, lit ce fichier.
 */
import type { CreationClient, Face } from "@/lib/creations/format";
import type { CleTressage } from "@/lib/creations/dessins";
import type { CleUnivers } from "@/lib/creations/univers";

/** « mixte » : brodée, avec une photo ou un design tout fait, qui restent imprimés. */
export type TechniqueFace = "impression" | "broderie" | "mixte";

export type ResumeCreation = {
  format: 2;
  /** Faces dessinées seulement. */
  faces: Partial<Record<Face, TechniqueFace>>;
  tressage: CleTressage | null;
  textes: string[];
  photos: number;
  /** Dessins et formes. */
  dessins: number;
  /** Designs tout faits, avec leurs mots exacts, sans ceux laissés vides. */
  univers: { design: CleUnivers; textes: string[] }[];
};

/** Technique d'une face, ou null si rien n'y est posé. */
export function techniqueDe({ calques, broderie }: CreationClient[Face]): TechniqueFace | null {
  if (calques.length === 0) return null;
  // Même règle que `seBrode` (faces.ts), qu'on n'importe pas ici.
  const imprimes = calques.filter((c) => c.type === "photo" || c.type === "univers").length;
  if (!broderie || imprimes === calques.length) return "impression";
  return imprimes > 0 ? "mixte" : "broderie";
}

export function resumer(creation: CreationClient): ResumeCreation {
  const calques = [...creation.devant.calques, ...creation.dos.calques];
  const [devant, dos] = [techniqueDe(creation.devant), techniqueDe(creation.dos)];
  return {
    format: 2,
    faces: { ...(devant && { devant }), ...(dos && { dos }) },
    tressage: creation.tressage,
    textes: calques.flatMap((c) => (c.type === "texte" ? [c.texte] : [])),
    photos: calques.filter((c) => c.type === "photo").length,
    dessins: calques.filter((c) => c.type === "forme" || c.type === "dessin").length,
    univers: calques.flatMap((c) => (c.type === "univers" ? [{ design: c.design, textes: c.textes.filter(Boolean) }] : [])),
  };
}

/** Le mot qui désigne la création : son premier texte, sinon le prénom de son design. */
export const premierMot = (r: { textes: readonly string[]; univers?: ResumeCreation["univers"] }): string | undefined => r.textes[0] ?? r.univers?.[0]?.textes[0];

/** Ce que le supplément paie, en un mot du message `etabli.prix.detailPlus` ; `faces` : « devant et dos », si les deux sont faites pareil. */
export function decrireSupplement(creation: CreationClient): { quoi: "impression" | "tressage" | "tressageImpression" | "broderie" | "impressionBroderie" | "mixte" | "tout"; faces: "deux" | "" } {
  const [devant, dos] = [techniqueDe(creation.devant), techniqueDe(creation.dos)];
  const emploie = (t: TechniqueFace) => devant === t || dos === t || devant === "mixte" || dos === "mixte";
  const [imprime, brode, tresse] = [emploie("impression"), emploie("broderie"), creation.tressage !== null];
  const quoi = brode ? (imprime ? (tresse ? "tout" : "impressionBroderie") : tresse ? "mixte" : "broderie") : tresse ? (imprime ? "tressageImpression" : "tressage") : "impression";
  return { quoi, faces: devant !== null && devant === dos ? "deux" : "" };
}

/** Les éléments du résumé, à réunir par des virgules. `t` : l'espace `creation.resume`. */
export function phrasesResume(t: (cle: string, valeurs?: Record<string, string | number>) => string, r: ResumeCreation): string[] {
  return [
    ...(r.faces.devant ? [t(`devant.${r.faces.devant}`)] : []),
    ...(r.faces.dos ? [t(`dos.${r.faces.dos}`)] : []),
    ...(r.tressage ? [t(`tressage.${r.tressage}`)] : []),
    ...r.univers.map(({ design, textes }) => t("design", { nom: t(`univers.${design}`), textes: textes.join(", ") })),
    ...r.textes.map((texte) => t("texte", { texte })),
    ...(r.photos > 0 ? [t("photos", { nombre: r.photos })] : []),
    ...(r.dessins > 0 ? [t("dessins", { nombre: r.dessins })] : []),
  ];
}
