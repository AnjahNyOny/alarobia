import { COLORIS_HARONA, TRACES_HARONA, type PartieHarona } from "./harona";
import { autour, feuille, placer, repeter, rond, suite, symetrique, type Pose } from "./traces";

/**
 * Formes et dessins des créations, en tracés SVG dans un carré de 100 × 100. Données pures : rien ne touche au
 * navigateur, le moteur en fait des `Path2D` au moment de peindre.
 */

const n = (x: number) => Math.round(x * 100) / 100;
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
  blason: "M50 2C62 9 78 12 92 11V52C92 75 74 90 50 98C26 90 8 75 8 52V11C22 12 38 9 50 2Z",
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

// ---------------------------------------------------------------- Pièces des dessins

/** Ravinala, l'arbre du voyageur : un éventail de palmes, nervure et entailles évidées, au bout de longs pétioles. */
const PALMES = suite(15, -176, -4);
const EVENTAIL = { x: 50, y: 66 };
const palme = feuille(33, 7.4) + placer(feuille(29, 0.9, true), { x: 2 });
const RAVINALA = [
  PALMES.map((angle, i) => placer(palme, { ...autour(EVENTAIL.x, EVENTAIL.y, i % 2 ? 19 : 16, angle), angle })).join(""),
  PALMES.map((angle) => placer("M0 -0.75H24V0.75H0Z", { ...EVENTAIL, angle })).join(""),
  "M40 62C44 70 46 76 46 98H54C54 76 56 70 60 62Q50 58 40 62Z",
];

/** Un baobab d'environ 100 de haut, pied en (0, 0). */
const HOUPPES: Pose[] = [
  { x: -17, y: -84, echelle: 1 }, { x: -7, y: -93, echelle: 1.1 }, { x: 6, y: -94, echelle: 1.05 }, { x: 17, y: -85, echelle: 1 }, { x: -24, y: -76, echelle: 0.7 }, { x: 24, y: -77, echelle: 0.7 },
];
const BAOBAB = [
  "M-8.5 0C-5.5 -10 -6.5 -40 -4.6 -72L4.6 -72C6.5 -40 5.5 -10 8.5 0Z",
  "M-4.6 -71C-8 -76 -14 -78 -25 -77L-25 -75C-14 -75 -8 -72 -4 -66ZM4.6 -71C8 -76 14 -78 25 -77L25 -75C14 -75 8 -72 4 -66ZM-4 -70C-5 -80 -8 -86 -12 -89L-10 -90C-5 -87 -2 -80 -1 -70ZM4 -70C5 -80 8 -86 12 -89L10 -90C5 -87 2 -80 1 -70Z",
  repeter("M-9 0C-9 -5 -4 -6 0 -6C4 -6 9 -5 9 0C6 2 -6 2 -9 0Z", HOUPPES),
];
const ALLEE: Pose[] = [{ x: 30, y: 97, echelle: 0.92 }, { x: 74, y: 97, echelle: 0.66 }, { x: 55, y: 97, echelle: 0.4 }];
/** Pièces d'un dessin à une seule encre. Séparées : deux tracés de sens contraires s'évident l'un l'autre. */
const encre = (couleur: string, traces: readonly string[]): Couche[] => traces.map((trace) => ({ couleur, trace }));

/** Un letchi de rayon 10, centré en (0, 0) : la boule, son ombre, ses écailles. */
const LETCHI = { boule: "M0 -10.4C6 -10.6 10.4 -6 10.2 0C10 6.4 5.6 10.6 0 10.8C-5.6 10.6 -10 6.4 -10.2 0C-10.4 -6 -6 -10.6 0 -10.4Z", ombre: "M8.4 -5.8C12 2.6 8 10.6 0 10.8C-4 10.7 -7.4 8.4 -9 5C-2 9 7 5.4 8.4 -5.8Z" };
const ECAILLES = [[-5, -4.6], [0.2, -6.6], [4.4, -3.4], [-1.4, -1.8], [-6.6, 0.6], [2.6, 1.2], [-3, 3], [1, 5.4], [6.4, 2.6]].map(([x, y]) => placer("M-1.5 -0.5Q0 1.9 1.5 -0.5Q0 0.7 -1.5 -0.5Z", { x, y })).join("");
const FEUILLE_LETCHI = feuille(23, 8.6) + placer(feuille(19, 0.8, true), { x: 1.5 });

/** Grappes de letchis posées dans le carré : un seul dessin, ou un semis. */
function letchis(grappes: readonly Pose[]): Couche[] {
  const fruits: Pose[] = [{ x: -9, y: 5 }, { x: 10, y: 3 }, { x: 1, y: 17 }];
  const partout = (trace: string) => grappes.map((g) => placer(trace, g)).join("");
  const sur = (trace: string) => partout(repeter(trace, fruits));
  return [
    { couleur: "#0E6B47", trace: partout(repeter(FEUILLE_LETCHI, [{ x: 0, y: -9, angle: -152 }, { x: 1, y: -9, angle: -34 }, { x: 0, y: -10, angle: -88, echelle: 0.86 }])) },
    { couleur: "#5B2B0E", trace: partout("M-0.8 -11H0.8L1.6 6H-1.4ZM-0.6 -10L-9.6 -3L-8.8 -1.8L0.6 -8ZM0.6 -10L10.4 -5L9.8 -3.6L-0.4 -8Z") },
    { couleur: "#E8264A", trace: sur(LETCHI.boule) },
    { couleur: "#B3123A", trace: sur(LETCHI.ombre) },
    { couleur: "#FFB3BF", trace: sur(ECAILLES) },
  ];
}

/** Marguerite rétro de rayon 10 : huit pétales ronds, et son cœur. */
const PETALES = Array.from({ length: 8 }, (_, i) => placer("M0 0C-3 -3 -4.6 -10 0 -10.2C4.6 -10 3 -3 0 0Z", { angle: i * 45 })).join("") + rond(0, 0, 3.4);

/** Rameau qui suit un cercle, de `de` à `a` degrés, feuilles par paires. */
function rameau(rayon: number, de: number, a: number, feuilles: number): string {
  const [debut, fin] = [autour(50, 50, rayon, de), autour(50, 50, rayon, a)];
  const interieur = autour(50, 50, rayon - 0.9, a);
  const retour = autour(50, 50, rayon - 0.9, de);
  const sens = a > de ? 1 : 0;
  const f = (p: { x: number; y: number }) => `${n(p.x)} ${n(p.y)}`;
  const tige = `M${f(debut)}A${rayon} ${rayon} 0 0 ${sens} ${f(fin)}L${f(interieur)}A${rayon - 0.9} ${rayon - 0.9} 0 0 ${1 - sens} ${f(retour)}Z`;
  const avance = sens ? 90 : -90;
  return (
    tige +
    suite(feuilles, de, a)
      .map((angle, i) => {
        const taille = 1 - 0.45 * (i / (feuilles - 1));
        const pied = autour(50, 50, rayon, angle);
        return [34, -34].map((ecart) => placer(feuille(11, 4.6), { ...pied, angle: angle + avance + ecart * (sens ? 1 : -1), echelle: taille })).join("");
      })
      .join("")
  );
}

/** Une moitié d'aile du papillon comète, puis son reflet. */
const AILE_HAUTE = "M50 24C60 12 78 3 97 5C98.5 7 98 10 95 13C90 25 82 36 70 42C62 45 55 44 50 40Z";
const AILE_BASSE = "M50 37C60 39 74 39 82 46C85 53 78 59 70 60C66 68 66 78 72 88C75 95 69 99 64 93C57 84 57 70 58 60C54 57 51 52 50 48Z";

export const DESSINS = {
  harona: PARTIES_HARONA.map((partie) => ({
    couleur: COLORIS_HARONA.lilas[partie],
    trace: TRACES_HARONA[partie],
    matrice: [0.47, 0, 0, 0.47, -10.1, -13] as const,
  })),
  ravinala: encre("#0E6B47", RAVINALA),
  baobabs: encre("#3A1638", [...BAOBAB.map((piece) => repeter(piece, ALLEE)), "M0 95.6C20 93.6 80 93.6 100 95.6V98.4H0Z"]),
  /** Un taxi-be vu de face, galerie chargée. Sa girouette est vide : on y écrit la destination. */
  taxi: [
    { couleur: "#1F2547", trace: "M20 90H33V97Q33 99 31 99H22Q20 99 20 97ZM67 90H80V97Q80 99 78 99H69Q67 99 67 97ZM4 45Q4 42 7 42H12V60H7Q4 60 4 57ZM96 45Q96 42 93 42H88V60H93Q96 60 96 57ZM17 14H83V16.4H17ZM22 14V20H24.4V14ZM75.6 14V20H78V14Z" },
    { couleur: "#FFC933", trace: "M24 19H76Q86 19 87 28L90 66V88Q90 92 86 92H14Q10 92 10 88V66L13 28Q14 19 24 19Z" },
    { couleur: "#FFFFFF", trace: "M10.2 66H89.8V73H10ZM20 23H80Q82 23 82 25V34Q82 36 80 36H20Q18 36 18 34V25Q18 23 20 23Z" },
    { couleur: "#1F2547", trace: "M18.6 39H81.4L84 62H16ZM36 76H64V79H36ZM36 81H64V84H36ZM30 87H70V94H30Z" },
    { couleur: "#8FC9E8", trace: "M20.4 41H49V60H18.2ZM51 41H79.6L81.8 60H51Z" },
    { couleur: "#E8431F", trace: `M10 66H90V68.4H10Z${rond(17, 87.5, 2)}${rond(83, 87.5, 2)}M20 3H41Q43 3 43 5V14H18V5Q18 3 20 3Z` },
    { couleur: "#FFFFFF", trace: `${rond(21, 79, 5.4)}${rond(79, 79, 5.4)}M33 89H67V92.2H33ZM24 41H28L23 60H19ZM57 41H60L57 60H54Z` },
    { couleur: "#B9A8F6", trace: "M47 6H61L64 14H44Z" },
    { couleur: "#0E8F5B", trace: "M66 4Q74 2 82 5V14H66Z" },
    { couleur: "#1F2547", trace: "M50 6C50 1 58 1 58 6H56.6C56.6 3 51.4 3 51.4 6ZM29.6 3H31.4V14H29.6ZM18 7.6H43V9H18Z" },
  ],
  /** Tête de zébu, comme gravée sur bois. */
  zebu: [
    { couleur: "#6B2A12", trace: symetrique("M50 34C54 33 57 31 59 30C72 30 82 22 82 8C82 5 81 2.6 80 1C92 8 97 24 88 35C82 42 72 44 64 43C66 46 66 49 66 51C71 46 80 45 89 49C85 57 76 60 67 57C66 66 63 72 61.6 80C61 91 56 97 50 97Z") },
    { couleur: "#F3DDB8", trace: symetrique("M50 40L55 45L52.6 60L54.6 74L50 78ZM57 51C60 49 63 50 64 53C61 55 58.6 54.6 57 51ZM59 60L64.4 58.6L64 61L58.6 62.6ZM58.6 65L63 64L62.4 66.4L58 67.6ZM58 70L61.6 69.4L61 71.6L57.4 72.4ZM50 82C54 82 57.6 80 58.6 83C58.6 88 55 93 50 93ZM73 50.4C77 49 81 49 84.6 50.4C81 53.4 77 54.6 73 54ZM85 14L88 15.4C88.4 18 88.4 20 88 22L84.6 20ZM83.6 23L87 25C86 27.4 84.6 29.4 83 31L80 28.4ZM78 30L80.6 33C78 35 75 36.4 72 37L71 33.6Z") },
    { couleur: "#6B2A12", trace: symetrique("M53 85C55.4 84 57 85 56.8 87C55 88.4 53.4 87.6 53 85ZM50 90H54L50 91.4Z") + rond(60.8, 52.4, 1.1) + rond(39.2, 52.4, 1.1) },
  ],
  /** Le maki de Madagascar, de face. */
  maki: [
    { couleur: "#5C5D66", trace: symetrique("M50 14C58 14 64 16 69 20C72 10 82 4 92 8C95 20 90 32 82 38C86 56 78 72 64 82C60 88 55 91 50 91Z") },
    { couleur: "#FFFFFF", trace: symetrique("M50 34C54 28 60 24 67 25C76 28 80 38 79 50C78 64 70 74 60 80C58 86 54 88 50 88ZM74 21C78 14 84 11 89 12.6C90 20 87 28 82 32C80 27 77 23.6 74 21Z") },
    { couleur: "#26262B", trace: symetrique("M55 48C58 39 68 36 74 43C78 51 73 61 64 62C57 62 53 56 55 48ZM50 66C55 66 58.6 68 58.4 71C57 75.4 53 77 50 77ZM77.6 21.4C80.4 18 83.6 16.4 86 16.8C86.4 21 85 25.4 82.4 28C81.4 25.4 79.8 23.2 77.6 21.4ZM49.2 76H50V81C53 83 56 82 58 79.4L59 80.4C56.6 84 52.6 84.6 50 82.6Z") },
    { couleur: "#FF9A1F", trace: rond(65.4, 50.4, 7.2) + rond(34.6, 50.4, 7.2) },
    { couleur: "#141416", trace: rond(64.8, 50.6, 4) + rond(35.2, 50.6, 4) },
    { couleur: "#FFFFFF", trace: rond(66.6, 48.6, 1.4) + rond(37, 48.6, 1.4) + "M46 68.6Q50 67 54 68.6Q50 70.4 46 68.6Z" },
  ],
  gateau: [
    { couleur: "#F0378F", trace: "M10 62Q10 54 18 54H82Q90 54 90 62V90H10ZM26 32Q26 28 30 28H70Q74 28 74 32V54H26Z" },
    { couleur: "#FFF4DC", trace: "M10 62Q10 54 18 54H82Q90 54 90 62V66C90 74 80 74 80 67C80 62 73 62 73 68C73 78 62 78 62 69C62 63 55 63 55 68C55 74 46 74 46 67C46 62 39 62 39 69C39 79 28 79 28 69C28 63 20 63 20 67C20 73 10 73 10 66ZM26 32Q26 28 30 28H70Q74 28 74 32V36C74 43 66 43 66 37C66 33 60 33 60 38C60 46 50 46 50 38C50 33 44 33 44 37C44 42 36 42 36 37C36 33 26 43 26 36Z" },
    { couleur: "#2F5BEA", trace: "M34 14H38V28H34ZM48 11H52V28H48ZM62 14H66V28H62ZM4 90H96V95H4Z" },
    { couleur: "#FFC933", trace: repeter("M0 -9C4 -4 4 0 0 1C-4 0 -4 -4 0 -9Z", [{ x: 36, y: 12 }, { x: 50, y: 9 }, { x: 64, y: 12 }]) + repeter(rond(0, 0, 1.9), [{ x: 18, y: 83 }, { x: 34, y: 84 }, { x: 50, y: 83 }, { x: 66, y: 84 }, { x: 82, y: 83 }]) },
  ],
  anneaux: [
    { couleur: "#C08A12", trace: anneau(35, 52, 30, 25.4) },
    { couleur: "#E0B13C", trace: anneau(65, 52, 30, 25.4) },
    { couleur: "#C08A12", trace: "M44.6 27.8L49.6 25.4A30 30 0 0 1 59.8 35.2L55.4 36.8A25.4 25.4 0 0 0 44.6 27.8Z" },
  ],
  ballon: [
    { couleur: "#111111", trace: rond(50, 50, 47) },
    { couleur: "#FFFFFF", trace: rond(50, 50, 43) },
    { couleur: "#111111", trace: rayons(5, 17, 13.8) },
    { couleur: "#111111", trace: "M50 7 62 10 58 22H42L38 10ZM49 20H51V34H49Z", tours: CINQ },
  ],
  /** Le papillon comète de Madagascar (Argema mittrei), reconnaissable à ses longues queues. */
  papillon: [
    { couleur: "#FFC933", trace: symetrique(AILE_BASSE) + symetrique(AILE_HAUTE) },
    { couleur: "#C2481D", trace: symetrique("M50 24C60 12 78 3 97 5C97.6 5.8 97.8 6.8 97.6 8C80 6.6 62 15 50 28ZM94 14.6L95 13C90 25 82 36 70 42C62 45 55 44 50 40V37.6C56 41 62 42 69 39C79 34.4 87 25.6 91 15.6ZM60.6 62C60 71 60.6 82 66 91C69 95 72.6 92 70.6 88.6C65.4 79 65 69 68 60.4L70 60C66 68 66 78 72 88C75 95 69 99 64 93C57 84 57 70 58 60Z") },
    { couleur: "#5A1530", trace: symetrique(rond(75, 21.6, 5) + rond(68, 49.4, 4.2)) + "M47.6 24C47.6 19 52.4 19 52.4 24L53 46C53 54 51 58 50 58C49 58 47 54 47 46Z" + symetrique("M50.8 21C53 14 57 9.4 62 7.6L62.6 8.8C58.4 11 55 15 52.4 21.4ZM56 11.6L56.4 7.4L57.6 7.6L57.6 10.4ZM53.8 15L52.8 11L54 10.6L55.2 13.4ZM58 11.6L62.6 12.4L62.4 13.6L57 13Z") },
    { couleur: "#FFF4DC", trace: symetrique(rond(75, 21.6, 2.4) + rond(68, 49.4, 1.9)) + "M47.4 29H52.6V31H47.4ZM47.2 35H52.8V37H47.2ZM47.4 41H52.6V43H47.4Z" },
  ],
  /** L'orchidée comète (Angraecum sesquipedale), étoile blanche à long éperon. */
  orchidee: [
    { couleur: "#4E8F5A", trace: "M50 44C58 62 46 74 52 97L49.6 98C42.6 76 53 62 46.6 46Z" + repeter(feuille(44, 9), [{ x: 50, y: 82, angle: -14 }, { x: 50, y: 84, angle: 194 }]) },
    { couleur: "#4E8F5A", trace: [-90, -22, 40, 140, 202].map((angle) => placer(feuille(42.6, 18.6), { ...autour(50, 40, -1, angle), angle })).join("") },
    { couleur: "#FFF4DC", trace: [-90, -22, 40, 140, 202].map((angle) => placer(feuille(40, 15), { x: 50, y: 40, angle })).join("") },
    { couleur: "#4E8F5A", trace: [-90, -22, 40, 140, 202].map((angle) => placer(feuille(26, 2.4), { ...autour(50, 40, 7, angle), angle })).join("") },
    { couleur: "#FFF4DC", trace: "M50 37C58 34 63 42 59 50C56 56 52 58 50 63C48 58 44 56 41 50C37 42 42 34 50 37Z" },
    { couleur: "#E0B13C", trace: "M50 39C53 39 54.6 42 53 45C52 47 51 48 50 51C49 48 48 47 47 45C45.4 42 47 39 50 39Z" },
  ],
  couchant: [
    { couleur: "#FFC933", trace: "M4 50A46 46 0 0 1 96 50V53H4Z" },
    { couleur: "#FF8A3D", trace: "M4.4 56H95.6L93.4 65.6H6.6Z" },
    { couleur: "#FF5A36", trace: "M8.4 69.4H91.6L86.4 77.6H13.6Z" },
    { couleur: "#D92C5C", trace: "M17.4 82H82.6Q68 96 50 96 32 96 17.4 82Z" },
  ],
  letchi: letchis([{ x: 50, y: 51.5, echelle: 1.68 }]),
  /** Letchis semés en haut et en bas : le milieu reste libre pour un nom. */
  verger: letchis([
    { x: 18, y: 17, angle: -14, echelle: 0.74 }, { x: 50, y: 14, angle: 8, echelle: 0.74 }, { x: 82, y: 17, angle: -6, echelle: 0.74 },
    { x: 18, y: 80, angle: 12, echelle: 0.74 }, { x: 50, y: 83, angle: -10, echelle: 0.74 }, { x: 82, y: 80, angle: 16, echelle: 0.74 },
  ]),
  marguerites: [
    { couleur: "#E8431F", trace: repeter(PETALES, [{ x: 27, y: 28, echelle: 2.7 }, { x: 84, y: 82, echelle: 1.6, angle: 12 }]) },
    { couleur: "#FFFFFF", trace: repeter(PETALES, [{ x: 78, y: 27, echelle: 1.9, angle: 20 }, { x: 24, y: 80, echelle: 1.8, angle: 8 }]) },
    { couleur: "#F0378F", trace: repeter(PETALES, [{ x: 56, y: 62, echelle: 2.1, angle: 10 }]) },
    { couleur: "#FFC933", trace: rond(27, 28, 7.6) + rond(84, 82, 4.6) + rond(78, 27, 5.4) + rond(24, 80, 5.2) + rond(56, 62, 6) },
  ],
  /** Deux rameaux qui montent en couronne ouverte. */
  rameaux: encre("#2F5D46", [symetrique(rameau(41, 98, 238, 13))]),
  /** La queue de l'écriture « base-ball », sous un nom. */
  paraphe: [{ couleur: "#E8431F", trace: "M2 58C26 47 62 42 97 43C99 43.4 99 45 97.4 46.4C91 51.6 87 56 84 62.4C83 64 81.4 64 80.8 62.4C80 58.6 78 56.4 74 55.4C52 51.6 26 53.4 3 60C1.4 60 1 58.8 2 58Z" }],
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
