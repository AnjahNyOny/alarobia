/**
 * Création figée dans une ligne de commande (`OrderItem.customization`, avec `format` à 2) : écrite par `placeOrder`,
 * relue par le client, le vendeur et les e-mails. Elle porte tout ce qu'il faut pour fabriquer l'objet et ne dépend plus
 * ni du produit ni de ses réglages. Fonctions pures.
 */
import { z } from "zod";
import { FACES, FORMAT_CREATION, lireCreation, type CreationClient, type Face, type ReglagesCreation } from "@/lib/creations/format";
import { CUSTOM_FILE, describeDesign, TEMPLATES, type DesignSummary, type Template } from "@/lib/customization";
import type { Fil } from "./fil";
import { resumer, type ResumeCreation } from "./resume";

export type CreationCommandee = {
  template: Template;
  creation: CreationClient;
  /** Surface imprimable de la taille commandée ; null si le vendeur ne l'avait pas mesurée. */
  surface: { widthMm: number; heightMm: number } | null;
  /** Fil des faces brodées, tel qu'il a été facturé. */
  fil: Partial<Record<Face, Fil>>;
  printFront: string | null;
  printBack: string | null;
  previewBack: string | null;
};

/** `print` et `printBack` : première et seconde face dessinées, comme dans `Customization`. */
export function figerCreation(c: Pick<CreationCommandee, "creation" | "surface" | "fil" | "previewBack"> & { template: string; print: string | null; printBack: string | null }): string {
  const devant = c.creation.devant.calques.length > 0;
  const dos = c.creation.dos.calques.length > 0;
  return JSON.stringify({
    template: c.template,
    format: FORMAT_CREATION,
    ...c.creation,
    surface: c.surface && { widthMm: c.surface.widthMm, heightMm: c.surface.heightMm },
    fil: c.fil,
    printFront: devant ? c.print : null,
    printBack: dos ? (devant ? c.printBack : c.print) : null,
    previewBack: c.previewBack,
  });
}

/** Une commande n'est pas revalidée contre les réglages actuels du produit : tout y est permis. */
const TOUT_PERMIS: ReglagesCreation = { techniques: { impression: true, broderie: true, tressage: true }, texteMax: Number.POSITIVE_INFINITY, photos: true };

const mesureFil = z.object({ cm2: z.number(), couleurs: z.number() });
const fichier = z.string().regex(CUSTOM_FILE).nullable().catch(null);
const copie = z.object({
  format: z.literal(FORMAT_CREATION),
  template: z.enum(TEMPLATES),
  surface: z.object({ widthMm: z.number().positive(), heightMm: z.number().positive() }).nullable().catch(null),
  fil: z.object({ devant: mesureFil.optional(), dos: mesureFil.optional() }).catch({}),
  printFront: fichier,
  printBack: fichier,
  previewBack: fichier,
});

const parse = (brut: string | null | undefined): unknown => {
  try {
    return brut ? JSON.parse(brut) : null;
  } catch {
    return null;
  }
};

/** Copie figée relue, ou null si elle est absente, illisible ou d'un autre format. */
export function lireCreationCommandee(brut: string | null | undefined): CreationCommandee | null {
  const valeur = parse(brut);
  const lue = copie.safeParse(valeur);
  const creation = lireCreation(valeur, TOUT_PERMIS);
  if (!lue.success || !creation.ok) return null;
  const { template, surface, fil, printFront, printBack, previewBack } = lue.data;
  return { template, creation: creation.creation, surface, fil, printFront, printBack, previewBack };
}

/** Résumé d'un article personnalisé, quel que soit le format de sa copie figée. */
export function decrireArticle(brut: string | null | undefined): DesignSummary | ResumeCreation | null {
  const commandee = lireCreationCommandee(brut);
  return commandee ? resumer(commandee.creation) : describeDesign(brut);
}

/** Photos du client, face par face, dans l'ordre des calques. */
export const photosDe = (creation: CreationClient): { face: Face; fichier: string }[] =>
  FACES.flatMap((face) => creation[face].calques.flatMap((c) => (c.type === "photo" ? [{ face, fichier: c.source }] : [])));
