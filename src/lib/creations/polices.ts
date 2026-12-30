import type { Creation } from "./creations";

/**
 * Les vingt et une écritures des créations. Chacune n'est téléchargée que si une création l'emploie, au moment de peindre.
 * « Enseigne » est l'Archivo du site : on reprend le fichier déjà chargé (variable CSS --font-archivo).
 */
export type Ecriture = { famille: string; graisse: number; /** Police à largeur variable. */ largeur?: "condensed" | "normal" };
type Police = Ecriture & { nom: string };

export const POLICES = {
  enseigne: { famille: "Archivo", graisse: 800, nom: "Enseigne", largeur: "condensed" },
  groovy: { famille: "Shrikhand", graisse: 400, nom: "Groovy" },
  tropical: { famille: "Pacifico", graisse: 400, nom: "Tropicale" },
  festival: { famille: "Lobster", graisse: 400, nom: "Festival" },
  calligraphie: { famille: "Great Vibes", graisse: 400, nom: "Calligraphie" },
  manuscrite: { famille: "Caveat", graisse: 700, nom: "Manuscrite" },
  bd: { famille: "Bangers", graisse: 400, nom: "Bande dessinée" },
  marqueur: { famille: "Permanent Marker", graisse: 400, nom: "Marqueur" },
  western: { famille: "Rye", graisse: 400, nom: "Western" },
  bulles: { famille: "Rubik Bubbles", graisse: 400, nom: "Bulles" },
  disco: { famille: "Monoton", graisse: 400, nom: "Disco" },
  pixel: { famille: "Press Start 2P", graisse: 400, nom: "Pixel" },
  gothique: { famille: "UnifrakturMaguntia", graisse: 400, nom: "Gothique" },
  affiche: { famille: "Abril Fatface", graisse: 400, nom: "Affiche" },
  ronde: { famille: "Baloo 2", graisse: 700, nom: "Ronde" },
  cyber: { famille: "Orbitron", graisse: 700, nom: "Futur" },
  haute: { famille: "Anton", graisse: 400, nom: "Haute" },
  bloc: { famille: "Alfa Slab One", graisse: 400, nom: "Université" },
  baseball: { famille: "Yellowtail", graisse: 400, nom: "Base-ball" },
  beignet: { famille: "Bagel Fat One", graisse: 400, nom: "Beignet" },
  elegante: { famille: "DM Serif Display", graisse: 400, nom: "Élégante" },
} as const satisfies Record<string, Police>;
export type ClePolice = keyof typeof POLICES;

/** Polices dont une création a besoin. */
export function policesDe(creation: Creation): ClePolice[] {
  return [...new Set(creation.calques.flatMap((c) => (c.type === "texte" ? [c.police] : [])))];
}

/** Feuille Google Fonts d'une seule famille. */
export function lienGoogleFonts({ famille, graisse, largeur }: Ecriture): string {
  const axes = largeur ? `:wdth,wght@62..125,${graisse}` : graisse === 400 ? "" : `:wght@${graisse}`;
  return `https://fonts.googleapis.com/css2?family=${famille.replaceAll(" ", "+")}${axes}&display=swap`;
}

/** Archivo telle que le site l'a chargée (« archivo, "Archivo Fallback"… »), si elle l'est. */
const archivoDuSite = () => getComputedStyle(document.documentElement).getPropertyValue("--font-archivo").trim();

/** Valeur de `ctx.font`, qui ne comprend pas les variables CSS. */
export function policeCanevas(cle: ClePolice, corps: number): string {
  const { famille, graisse, largeur = "normal" }: Police = POLICES[cle];
  const familles = (cle === "enseigne" && archivoDuSite()) || `"${famille}", sans-serif`;
  return `${graisse} ${largeur} ${corps}px ${familles}`;
}

const feuilles = new Map<string, Promise<void>>();

/** Pose le lien Google Fonts d'une famille, une seule fois. Un échec réseau n'est pas retenu : le suivant réessaie. */
function feuille(ecriture: Ecriture): Promise<void> {
  const adresse = lienGoogleFonts(ecriture);
  const connue = feuilles.get(adresse);
  if (connue) return connue;
  const chargement = new Promise<void>((resolve, reject) => {
    const lien = document.createElement("link");
    lien.rel = "stylesheet";
    lien.href = adresse;
    lien.onload = () => resolve();
    lien.onerror = () => {
      lien.remove();
      feuilles.delete(adresse);
      reject(new Error(`Police « ${ecriture.famille} » introuvable`));
    };
    document.head.appendChild(lien);
  });
  feuilles.set(adresse, chargement);
  return chargement;
}

/**
 * Faces d'une police dont la feuille vient d'arriver. Safari annonce la feuille chargée un peu avant d'en connaître les
 * polices : `document.fonts.load` rend alors une liste vide (78 fois sur 96 dans WebKit, prêtes 250 ms plus tard, mesuré
 * le 26/12/2026). On redemande donc, trois secondes au plus, avant de conclure que la police manque.
 */
export async function facesPretes(charger: () => Promise<FontFace[]>): Promise<FontFace[]> {
  const fin = Date.now() + 3000;
  let faces = await charger();
  while (faces.length === 0 && Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 40));
    faces = await charger();
  }
  return faces;
}

/** Charge des polices, avec les caractères de `texte`. Rejette si l'une d'elles manque. */
export async function chargerEcritures(ecritures: readonly Ecriture[], texte: string): Promise<void> {
  await Promise.all(
    ecritures.map(async (ecriture) => {
      const { famille, graisse, largeur = "normal" } = ecriture;
      const duSite = famille === POLICES.enseigne.famille ? archivoDuSite() : "";
      if (!duSite) await feuille(ecriture);
      // Seulement la vraie police : une police de remplacement locale absente de l'appareil ferait tout échouer.
      const seule = duSite ? duSite.split(",")[0] : `"${famille}"`;
      // « A » en plus : Google découpe ses polices par alphabet, un prénom hors de tous ne chargerait rien.
      const faces = await facesPretes(() => document.fonts.load(`${graisse} ${largeur} 40px ${seule}`, `${texte}A`));
      if (!faces.length) throw new Error(`Police « ${famille} » introuvable`);
    }),
  );
}

export const chargerPolices = (cles: readonly ClePolice[], texte: string) => chargerEcritures(cles.map((cle) => POLICES[cle]), texte);
