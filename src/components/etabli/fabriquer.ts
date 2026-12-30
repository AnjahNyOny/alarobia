import { FACES, facePourMoteur, type Face } from "@/lib/creations/faces";
import type { CreationClient } from "@/lib/creations/format";
import { TOUS_OBJETS, zoneUtile, vueDe } from "@/lib/creations/objets";
import { teinte } from "@/lib/etabli/atelier";
import { tailleImpression } from "@/lib/etabli/impression";
import { rapportDe, surfaceDe, type ProduitEtabli } from "@/lib/etabli/produit";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { canvasBlob, sendBlob, type SendError } from "./send-image";

type Moteur = typeof import("@/lib/creations/moteur");
export type Fichiers = Partial<Record<Face, { apercu: string; impression: string }>>;

const LARGEUR_APERCU = 900;
const COTE_MINIMAL = 800;
const adresse = (fichier: string) => `/uploads/${fichier}`;

class EchecEnvoi extends Error {
  constructor(readonly motif: SendError) {
    super(motif);
  }
}

async function envoyer(blob: Blob): Promise<string> {
  const envoi = await sendBlob(blob);
  if (!envoi.ok) throw new EchecEnvoi(envoi.error);
  return envoi.image.name;
}

/**
 * Peint et envoie les fichiers d'une création : pour chaque face dessinée, l'aperçu montré au panier et le dessin à plat
 * que le vendeur imprime. Un objet seulement tressé n'a que son aperçu. `null` : une image ou une police manque.
 */
export async function fabriquer(moteur: Moteur, produit: ProduitEtabli, creation: CreationClient, taille: string): Promise<{ ok: true; fichiers: Fichiers } | { ok: false; erreur: SendError | null }> {
  const rapport = rapportDe(produit, taille);
  const dessinees = FACES.filter((f) => creation[f].calques.length > 0);

  const preparer = async (face: Face): Promise<[Face, { apercu: string; impression: string }]> => {
    const dessin = facePourMoteur(creation, face, adresse);
    const canvas = document.createElement("canvas");
    await moteur.peindre(canvas, { objet: produit.objet, face, rapport, creation: dessin, couleur: teinte(creation.couleur) }, { largeur: LARGEUR_APERCU });
    const apercu = await canvasBlob(canvas, "image/webp", 0.9);
    let impression: Blob | null = null;
    if (dessin.calques.length > 0) {
      const [, , l, h] = zoneUtile(produit.objet, face, rapport);
      const [largeurPhoto, hauteurPhoto] = vueDe(produit.objet, face).dimensions;
      let { largeur, hauteur } = tailleImpression(surfaceDe(produit, taille), (h * hauteurPhoto) / (l * largeurPhoto));
      do {
        await moteur.peindreImpression(canvas, dessin, { largeur, hauteur, rond: TOUS_OBJETS[produit.objet].rond });
        impression = await canvasBlob(canvas, "image/png");
        [largeur, hauteur] = [Math.round(largeur * 0.8), Math.round(hauteur * 0.8)];
      } while (impression.size > MAX_UPLOAD_BYTES && Math.max(largeur, hauteur) >= COTE_MINIMAL);
      if (impression.size > MAX_UPLOAD_BYTES) throw new EchecEnvoi("tooLarge");
    }
    return [face, { apercu: await envoyer(apercu), impression: impression ? await envoyer(impression) : "" }];
  };

  try {
    const faits: [Face, { apercu: string; impression: string }][] = [];
    // L'une après l'autre : deux grands canevas à la fois font tomber l'onglet d'un petit téléphone.
    for (const face of dessinees.length > 0 ? dessinees : (["devant"] as const)) faits.push(await preparer(face));
    return { ok: true, fichiers: Object.fromEntries(faits) };
  } catch (e) {
    return { ok: false, erreur: e instanceof EchecEnvoi ? e.motif : null };
  }
}
