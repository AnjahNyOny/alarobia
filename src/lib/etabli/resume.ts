/**
 * Résumé d'une création, montré sous le nom d'un article : panier, commande, e-mails. Rien d'autre que des types n'est
 * importé : le tiroir du panier, présent sur toutes les pages, lit ce fichier.
 */
import type { CreationClient, Face } from "@/lib/creations/format";
import type { CleTressage } from "@/lib/creations/dessins";

/** « mixte » : brodée, avec une photo, qui reste imprimée. */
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
};

/** Technique d'une face, ou null si rien n'y est posé. */
export function techniqueDe({ calques, broderie }: CreationClient[Face]): TechniqueFace | null {
  if (calques.length === 0) return null;
  const photos = calques.filter((c) => c.type === "photo").length;
  if (!broderie || photos === calques.length) return "impression";
  return photos > 0 ? "mixte" : "broderie";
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
  };
}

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
    ...r.textes.map((texte) => t("texte", { texte })),
    ...(r.photos > 0 ? [t("photos", { nombre: r.photos })] : []),
    ...(r.dessins > 0 ? [t("dessins", { nombre: r.dessins })] : []),
  ];
}
