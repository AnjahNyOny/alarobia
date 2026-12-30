/**
 * Prix d'une création, ligne par ligne. Le navigateur l'affiche en direct, le serveur le recalcule avec le même code à
 * chaque lecture du panier : jamais un montant reçu du client.
 */
import { FACES, nombreDePhotos, seBrode, type Face } from "@/lib/creations/faces";
import type { CreationClient } from "@/lib/creations/format";
import { embroideryCents } from "@/lib/techniques";
import { mesurerFil, type Fil } from "./fil";
import { surfaceDe, type ProduitEtabli } from "./produit";

export type LignePrix =
  | { cle: "objet"; cents: number }
  | { cle: "tressage"; cents: number }
  /** `face` : précisée seulement quand les deux faces portent un dessin. `photo` : photo imprimée sur une face brodée. */
  | { cle: "impression"; face?: Face; photo: boolean; cents: number }
  | { cle: "broderie"; face?: Face; cents: number }
  /** Supplément de surface, puis de couleurs, d'une face brodée. */
  | { cle: "fil"; cm2: number; cents: number }
  | { cle: "couleursFil"; couleurs: number; cents: number }
  | { cle: "photos"; nombre: number; cents: number };

export type Devis = { lignes: LignePrix[]; unitaireCents: number; fil: Partial<Record<Face, Fil>> };

/**
 * Le tressage et l'impression sortent de la même presse : un objet tressé puis imprimé sur une face ne paie que le plus
 * cher des deux (décision du propriétaire, 24/12/2026 : « tressage au prix d'une impression simple »). La seconde face
 * imprimée et la broderie s'ajoutent.
 */
export function devis(p: ProduitEtabli, creation: CreationClient, taille: string): Devis {
  const { impression, broderie, tressage } = p.techniques;
  const lignes: LignePrix[] = [{ cle: "objet", cents: p.priceCents }];
  const fil: Devis["fil"] = {};
  const faces = FACES.filter((f) => creation[f].calques.length > 0);

  const impressions = faces.flatMap((f) => {
    const { calques, broderie: brodee } = creation[f];
    const imprimes = brodee ? calques.filter((c) => !seBrode(c)) : calques;
    return imprimes.length > 0 && impression ? [{ cle: "impression" as const, ...(faces.length > 1 && { face: f }), photo: brodee && imprimes.every((c) => c.type === "photo"), cents: impression.cents }] : [];
  });
  if (creation.tressage && tressage) {
    const comprise = impressions.shift();
    lignes.push({ cle: "tressage", cents: Math.max(tressage.cents, comprise?.cents ?? 0) });
  }

  const surface = surfaceDe(p, taille);
  for (const f of faces) {
    const { calques, broderie: brodee } = creation[f];
    const cousus = calques.filter(seBrode);
    if (brodee && cousus.length > 0 && broderie && surface) {
      const mesure = mesurerFil(cousus, surface.widthMm, surface.heightMm);
      fil[f] = mesure;
      const base = broderie.cents;
      const avecSurface = embroideryCents(broderie, { areaCm2: mesure.cm2, colors: 0 });
      const total = embroideryCents(broderie, { areaCm2: mesure.cm2, colors: mesure.couleurs });
      lignes.push({ cle: "broderie", ...(faces.length > 1 && { face: f }), cents: base });
      if (avecSurface > base) lignes.push({ cle: "fil", cm2: mesure.cm2, cents: avecSurface - base });
      if (total > avecSurface) lignes.push({ cle: "couleursFil", couleurs: mesure.couleurs, cents: total - avecSurface });
    }
    lignes.push(...impressions.filter((l) => (l.face ?? faces[0]) === f));
  }

  const enPlus = nombreDePhotos(creation) - 1;
  if (enPlus > 0 && p.photoCents > 0) lignes.push({ cle: "photos", nombre: enPlus, cents: enPlus * p.photoCents });
  return { lignes, unitaireCents: lignes.reduce((n, l) => n + l.cents, 0), fil };
}
