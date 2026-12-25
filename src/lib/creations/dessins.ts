import { COLORIS_HARONA, TRACES_HARONA, type PartieHarona } from "./harona";

/**
 * Formes et dessins des créations, en tracés SVG dans un carré de 100 × 100. Données pures : rien ne touche au
 * navigateur, le moteur en fait des `Path2D` au moment de peindre.
 */

const n = (x: number) => Math.round(x * 100) / 100;
/** Cercle. Tous les tracés tournent dans le même sens : réunis, ils s'ajoutent. `trou` le parcourt à l'envers. */
const rond = (x: number, y: number, r: number, trou = false) => {
  const sens = trou ? 0 : 1;
  return `M${n(x - r)} ${n(y)}A${r} ${r} 0 1 ${sens} ${n(x + r)} ${n(y)}A${r} ${r} 0 1 ${sens} ${n(x - r)} ${n(y)}Z`;
};
const anneau = (x: number, y: number, r: number, creux: number) => rond(x, y, r) + rond(x, y, creux, true);
/** Étoile à `pointes` branches, entre deux rayons. */
const rayons = (pointes: number, dehors: number, dedans: number) =>
  Array.from({ length: pointes * 2 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / pointes;
    const r = i % 2 ? dedans : dehors;
    return `${i ? "L" : "M"}${n(50 + r * Math.cos(angle))} ${n(50 + r * Math.sin(angle))}`;
  }).join("") + "Z";
const fleur = (petales: number, rayon: number, distance: number) =>
  Array.from({ length: petales }, (_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / petales;
    return rond(50 + distance * Math.cos(angle), 50 + distance * Math.sin(angle), rayon);
  }).join("") + rond(50, 50, distance);

export const FORMES = {
  coeur: "M50 92C12 62 4 42 6 28 9 6 38 4 50 26 62 4 91 6 94 28 96 42 88 62 50 92Z",
  etoile: rayons(5, 49, 23),
  cercle: rond(50, 50, 47),
  fleur: fleur(6, 19, 29),
  soleil: rayons(16, 49, 34),
  eclair: "M60 3 16 57H45L37 97 84 40H54Z",
  nuage: rond(28, 60, 21) + rond(50, 44, 26) + rond(74, 58, 22) + "M28 60H74V81H28Z",
  losange: "M50 3 92 50 50 97 8 50Z",
  bulle: "M20 10H80Q95 10 95 25V58Q95 73 80 73H50L28 94V73H20Q5 73 5 58V25Q5 10 20 10Z",
  couronne: "M10 84 4 28 30 50 50 14 70 50 96 28 90 84Z",
  carre: "M18 4H82Q96 4 96 18V82Q96 96 82 96H18Q4 96 4 82V18Q4 4 18 4Z",
  arche: "M10 97V48A40 44 0 0 1 90 48V97Z",
  badge: rayons(24, 49, 44),
  vague: "M2 40C18 18 30 18 50 40S82 62 98 40V62C82 84 70 84 50 62S18 40 2 62Z",
} as const;
export type CleForme = keyof typeof FORMES;

/** Une couche d'un dessin : sa couleur et son tracé, répété en tournant autour du centre ou replacé par une matrice. */
export type Couche = {
  couleur: string;
  trace: string;
  /** Angles, en degrés, auxquels le tracé est répété autour de (50, 50). */
  tours?: readonly number[];
  /** Matrice [a, b, c, d, e, f] pour un tracé écrit dans un autre repère. */
  matrice?: readonly [number, number, number, number, number, number];
};

const CINQ = [0, 72, 144, 216, 288];
const PARTIES_HARONA: PartieHarona[] = ["lisiere", "corps", "losanges", "anse"];

export const DESSINS = {
  harona: PARTIES_HARONA.map((partie) => ({
    couleur: COLORIS_HARONA.lilas[partie],
    trace: TRACES_HARONA[partie],
    matrice: [0.47, 0, 0, 0.47, -10.1, -13] as const,
  })),
  taxi: [
    { couleur: "#FFC933", trace: "M6 72V34Q6 22 18 22H70Q80 22 85 32L93 48Q96 50 96 56V72Z" },
    { couleur: "#FFFFFF", trace: "M6 52H96V58H6Z" },
    { couleur: "#16324F", trace: "M13 30H29V47H13ZM33 30H49V47H33ZM53 30H69V47H53ZM73 30H76Q80 31 82 35L88 47H73Z" },
    { couleur: "#111111", trace: rond(27, 73, 11) + rond(76, 73, 11) },
    { couleur: "#FFFFFF", trace: rond(27, 73, 4.5) + rond(76, 73, 4.5) },
    { couleur: "#FF5A36", trace: "M22 14H60V20H22Z" },
  ],
  zebu: [
    { couleur: "#F3E3C3", trace: "M31 40C6 40 2 16 9 4 13 22 26 26 38 30ZM69 40C94 40 98 16 91 4 87 22 74 26 62 30Z" },
    { couleur: "#8A3412", trace: "M50 14C62 14 66 24 65 32L84 38 80 48 67 46C66 62 62 74 60 82 58 94 42 94 40 82 38 74 34 62 33 46L20 48 16 38 35 32C34 24 38 14 50 14Z" },
    { couleur: "#F6C9A6", trace: "M40 76Q50 68 60 76 61 92 50 92 39 92 40 76Z" },
    { couleur: "#111111", trace: rond(41, 50, 3.6) + rond(59, 50, 3.6) + rond(46, 83, 1.9) + rond(54, 83, 1.9) },
  ],
  gateau: [
    { couleur: "#F0378F", trace: "M12 62Q12 54 20 54H80Q88 54 88 62V88H12Z" },
    { couleur: "#FFFFFF", trace: "M12 64Q12 54 20 54H80Q88 54 88 64 88 74 80 72 74 80 67 72 60 80 52 72 44 82 36 72 29 80 22 72 12 76 12 64Z" },
    { couleur: "#FFC933", trace: "M26 34H74V54H26Z" },
    { couleur: "#FF5A36", trace: "M26 40H74V46H26Z" },
    { couleur: "#2F5BEA", trace: "M46 16H54V34H46Z" },
    { couleur: "#FFC933", trace: "M50 1Q58 10 50 15 42 10 50 1Z" },
    { couleur: "#111111", trace: "M6 88H94V94H6Z" },
  ],
  anneaux: [
    { couleur: "#D9A514", trace: anneau(36, 60, 27, 19) },
    { couleur: "#F2C84B", trace: anneau(66, 60, 27, 19) },
    { couleur: "#8FD3F4", trace: "M56 8H76L84 18 66 34 48 18Z" },
  ],
  ballon: [
    { couleur: "#111111", trace: rond(50, 50, 47) },
    { couleur: "#FFFFFF", trace: rond(50, 50, 43) },
    { couleur: "#111111", trace: rayons(5, 17, 13.8) },
    { couleur: "#111111", trace: "M50 7 62 10 58 22H42L38 10ZM49 20H51V34H49Z", tours: CINQ },
  ],
  papillon: [
    { couleur: "#7A5CF0", trace: "M50 44C40 10 6 6 6 30 6 46 24 54 48 52ZM50 44C60 10 94 6 94 30 94 46 76 54 52 52Z" },
    { couleur: "#FF7DB6", trace: "M48 52C24 52 14 66 20 80 28 94 46 82 50 58ZM52 52C76 52 86 66 80 80 72 94 54 82 50 58Z" },
    { couleur: "#FFC933", trace: rond(23, 28, 7) + rond(77, 28, 7) + rond(31, 72, 5) + rond(69, 72, 5) },
    { couleur: "#111111", trace: "M47 34Q50 28 53 34L52 82Q50 88 48 82ZM49 34Q44 18 36 16L37 13Q48 17 51 32ZM51 34Q56 18 64 16L63 13Q52 17 49 32Z" },
  ],
  orchidee: [
    { couleur: "#FFF4C9", trace: "M50 50C34 34 38 6 50 2 62 6 66 34 50 50Z", tours: CINQ },
    { couleur: "#F0378F", trace: "M50 46C62 50 66 66 56 76Q50 70 44 76C34 66 38 50 50 46Z" },
    { couleur: "#FFC933", trace: rond(50, 50, 7) },
  ],
  couchant: [
    { couleur: "#FFC933", trace: "M4 50A46 46 0 0 1 96 50Z" },
    { couleur: "#FF8A3D", trace: "M4.5 54H95.5L93 65H7Z" },
    { couleur: "#FF5A36", trace: "M9.5 69H90.5L84 79H16Z" },
    { couleur: "#F0378F", trace: "M20 83H80Q66 96 50 96 34 96 20 83Z" },
  ],
  letchi: [
    { couleur: "#0E8F5B", trace: "M52 30C56 8 78 2 96 8 90 24 72 32 52 30Z" },
    { couleur: "#8A3412", trace: "M46 30Q46 12 38 4L43 2Q52 12 51 30Z" },
    { couleur: "#E8264A", trace: rond(46, 62, 34) },
    {
      couleur: "#FF8FA3",
      trace: [[30, 50], [44, 44], [58, 50], [36, 63], [50, 60], [64, 64], [30, 76], [44, 77], [58, 78]].map(([x, y]) => rond(x, y, 2.8)).join(""),
    },
  ],
} as const satisfies Record<string, readonly Couche[]>;
export type CleDessin = keyof typeof DESSINS;

/** Couleurs du tressage : la trame, les brins, et le brin de couleur qui revient tous les six. */
export const TRESSAGES = {
  rose: ["#7A0A40", "#F0378F", "#FFC46B"],
  bleu: ["#0B1A4A", "#2F5BEA", "#FFD21F"],
  vert: ["#06301F", "#0E8F5B", "#FFC933"],
  lilas: ["#3B2A80", "#B9A8F6", "#FFC933"],
  feu: ["#5E1408", "#FF4B2E", "#FFD0E4"],
} as const;
export type CleTressage = keyof typeof TRESSAGES;
