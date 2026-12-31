/**
 * Le panier des pages (`Harona`) : celui du logo (`harona.ts`, même repère), retracé pour être montré en grand et rempli.
 * Les losanges sont ceux d'un tressage régulier enroulé autour du panier : ils se resserrent vers les côtés, suivent la
 * courbe du bord et finissent en pointes égales. Le logo et le dessin à imprimer gardent leurs propres tracés.
 */
const AXE = 128;
/** Pointe du milieu, base, et le milieu du grand losange. */
const HAUT = 92;
const BAS = 238;
/** Demi-losange : 10° de tour (70° du milieu au bord) et un neuvième de la hauteur. */
const TOUR = 10;
const BORD = 7;
const H = (BAS - HAUT) / 9;
/** Demi-taille du grand losange où s'écrit le mot, en demi-losanges. */
const FACE = 5;
/** Demi-épaisseur de la lisière, en part de demi-losange. */
const LISIERE = 0.1;
/** Le bord remonte de 8 vers les côtés : on voit le panier d'un peu au-dessus. */
const COURBE = 8;

const arrondi = (v: number) => Math.round(v * 10) / 10;
const sin = (degres: number) => Math.sin((degres * Math.PI) / 180);
/** Demi-largeur à la hauteur j : ventrue au milieu, resserrée à la base. */
const demiLargeur = (j: number) => {
  const v = j / 9;
  return 97 + 15 * v - 20 * v * v;
};
/** Point du tressage : i demi-losanges depuis l'axe, j depuis le haut. */
function point(i: number, j: number) {
  const x = sin(i * TOUR) / sin(BORD * TOUR);
  return `${arrondi(AXE + x * demiLargeur(j))} ${arrondi(HAUT + j * H - COURBE * x * x * (1 - j / 14))}`;
}
const trace = (points: string[]) => `M${points.join("L")}Z`;
const losange = (i: number, j: number, t: number) => trace([point(i - t, j), point(i, j - t), point(i + t, j), point(i, j + t)]);
const suite = (de: number, a: number, pas: number) => Array.from({ length: Math.floor(Math.abs(a - de) / pas) + 1 }, (_, k) => de + Math.sign(a - de) * k * pas);

/** Les losanges à droite de la face (la gauche en est le reflet) ; les rangs pairs prennent la couleur vive. */
const mailles = suite(1, 10, 1).flatMap((j) =>
  suite(1, BORD, 1)
    .filter((i) => (i + j) % 2 !== 0 && i + Math.abs(j - FACE) > FACE)
    .map((i) => ({ i, j, vif: j % 2 === 0 })),
);
const T = 1 - LISIERE;
/** Deux brins par losange, dans le sens de la fibre : un rang penche d'un côté, le suivant de l'autre. */
const fibre = ({ i, j, vif }: (typeof mailles)[number]) =>
  [-0.3, 0.3]
    .map((d) => {
      const s = vif ? -1 : 1;
      // Parallèle à un côté du losange, à la distance d de son milieu.
      return `M${point(i + s * (d - T / 2), j + d + T / 2)}L${point(i + s * (d + T / 2), j + d - T / 2)}`;
    })
    .join("");

/** Les pointes du bord, de gauche à droite ; `e` : ce que la lisière dépasse. */
const pointes = (e: number) => suite(-BORD, BORD, 1).map((i) => point(i, (i % 2 === 0 ? 0 : 1) - e));
const cote = suite(1, 7, 1);
/** La base : deux coins ronds et un fond à peine bombé. */
const BASE = `Q${AXE + 88} 235 ${AXE + 62} 237.2Q${AXE} 240.4 ${AXE - 62} 237.2Q${AXE - 88} 235 `;

export const PANIER = {
  /** Silhouette, lisière comprise ; sert aussi de découpe aux losanges. */
  corps: `M${[...pointes(LISIERE * 1.6), ...cote.map((j) => point(BORD, j))].join("L")}${BASE}${cote.toReversed().map((j) => point(-BORD, j)).join("L")}Z`,
  face: losange(0, FACE, FACE - LISIERE),
  /** Moitié droite du tressage, à refléter par `REFLET`. */
  losanges: mailles.filter((m) => !m.vif).map((m) => losange(m.i, m.j, T)).join(""),
  losangesVifs: mailles.filter((m) => m.vif).map((m) => losange(m.i, m.j, T)).join(""),
  fibres: mailles.map(fibre).join(""),
  /** L'intérieur, vu par l'ouverture : le bord arrière a les mêmes pointes, décalées d'un demi-losange. */
  dedans: trace([
    ...suite(1 - BORD, BORD - 1, 1).map((i) => {
      const x = sin(i * TOUR) / sin(BORD * TOUR);
      return `${arrondi(AXE + x * 96)} ${arrondi(HAUT - COURBE - 7 * (1 - x * x) + (i % 2 === 0 ? H * 0.7 : 0))}`;
    }),
    "222 124",
    "34 124",
  ]),
  anse: "M80 122V86Q80 36 128 36Q176 36 176 86V122",
} as const;

/** Reflet autour de l'axe du panier. */
export const REFLET = `matrix(-1 0 0 1 ${2 * AXE} 0)`;
