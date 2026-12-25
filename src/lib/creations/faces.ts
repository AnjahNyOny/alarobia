import type { Technique } from "@/lib/techniques";
import type { Creation } from "./creations";
import type { CreationClient } from "./format";

/**
 * Lecture d'une création de client, sans sa validation : le navigateur n'a besoin que de ceci pour afficher un prix, et
 * ne télécharge pas Zod (`format.ts`, qui réexporte tout ce module).
 */
export const FACES = ["devant", "dos"] as const;
export type Face = (typeof FACES)[number];

const remplie = (f: CreationClient[Face]) => f.calques.length > 0;

/** Techniques qu'emploie une création. Les photos d'une face brodée restent imprimées. */
export function techniquesEmployees(c: CreationClient): Technique[] {
  const faces = FACES.map((f) => c[f]).filter(remplie);
  const employees: Technique[] = [];
  if (faces.some((f) => !f.broderie || f.calques.some((x) => x.type === "photo"))) employees.push("impression");
  if (faces.some((f) => f.broderie && f.calques.some((x) => x.type !== "photo"))) employees.push("broderie");
  if (c.tressage) employees.push("tressage");
  return employees;
}

/** Photos posées sur l'objet, les deux faces ensemble : la première est comprise dans le prix. */
export const nombreDePhotos = (c: CreationClient) => FACES.reduce((n, f) => n + c[f].calques.filter((x) => x.type === "photo").length, 0);

/** Une face pour le moteur : `adresse` donne l'adresse d'une photo à partir de son nom de fichier. */
export function facePourMoteur(c: CreationClient, nom: Face, adresse: (fichier: string) => string): Creation {
  return {
    calques: c[nom].calques.map((x) => (x.type === "photo" ? { ...x, source: adresse(x.source) } : x)),
    broderie: c[nom].broderie,
    ...(c.tressage && { tressage: c.tressage }),
  };
}
