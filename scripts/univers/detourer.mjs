// Détoure les photos vierges (fond vert, ou gris pour les premières) : docs/redesign/univers/vierges/*.webp → SORTIE/*.webp, fond transparent,
// rognées au plus près de l'objet.
//   node scripts/univers/detourer.mjs [filtre…]          sortie dans docs/redesign/univers/detourees
//   PLANCHE=/chemin.jpg node …                           écrit aussi une planche de contrôle sur fond magenta
import { mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ICI = (d) => fileURLToPath(new URL(`../../docs/redesign/univers/${d}/`, import.meta.url));
const ENTREE = ICI("vierges"), SORTIE = process.env.SORTIE ?? ICI("detourees"), filtres = process.argv.slice(2);
/** Écart au gris du fond, par canal en moyenne, en dessous duquel un pixel peut être du fond. */
const SEUIL = 17;
/** Une zone de fond enfermée dans l'objet (anse, sangle) compte à partir de cette part de l'image. */
const TROU = 0.0015;
/** Largeur de l'ombre portée, en pixels. */
const OMBRE = 9;

/** Rogne au plus près de ce qui est visible. */
function decouper(S, L, H) {
  let [x0, y0, x1, y1] = [L, H, 0, 0]; for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) if (S[(y * L + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return sharp(S, { raw: { width: L, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 });
}

/** Objets qui ont une couleur à eux (bois, métal) ; les autres sont blancs ou noirs, tout reflet vert en part. */
const COLORES = /affiche|gourde/;
/** Fond vert : l'opacité se lit dans l'excès de vert, ombres comprises, puis le reflet vert est retiré de l'objet. */
function vert(D, n, nom) {
  const S = Buffer.alloc(n * 4), exces = (i) => D[i * 3 + 1] - Math.max(D[i * 3], D[i * 3 + 2]);
  for (let i = 0; i < n; i++) {
    const [r, v, b] = [D[i * 3], D[i * 3 + 1], D[i * 3 + 2]], haut = Math.max(r, b);
    // Part de vert rapportée à la clarté : une ombre sur le fond reste du fond.
    const part = exces(i) / Math.max(40, v), a = Math.max(0, Math.min(1, (0.5 - part) / 0.32)), net = Math.min(v, haut);
    const gris = Math.round((r + net + b) / 3), c = COLORES.test(nom) ? [r, net, b] : [gris, gris, gris];
    S[i * 4] = c[0]; S[i * 4 + 1] = c[1]; S[i * 4 + 2] = c[2]; S[i * 4 + 3] = Math.round(a * 255);
  }
  return S;
}

export async function detourer(source, nom = "") {
  const { data: D, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: L, height: H } = info, n = L * H;
  if (D[3 * (2 * L + 2) + 1] - Math.max(D[3 * (2 * L + 2)], D[3 * (2 * L + 2) + 2]) > 60) return decouper(vert(D, n, nom), L, H);
  // Le fond n'est pas tout à fait uni : on le modélise par un plan ajusté sur le bord de l'image.
  const bord = []; for (let x = 0; x < L; x += 4) bord.push([x, 2], [x, H - 3]); for (let y = 0; y < H; y += 4) bord.push([2, y], [L - 3, y]);
  const mediane = (v) => v.sort((a, b) => a - b)[v.length >> 1];
  const plan = [0, 1, 2].map((c) => { const v = (pts) => mediane(pts.map(([x, y]) => D[(y * L + x) * 3 + c])); const g = v(bord.filter(([x]) => x < 4)), d = v(bord.filter(([x]) => x > L - 5)), h = v(bord.filter(([, y]) => y < 4)), b = v(bord.filter(([, y]) => y > H - 5)); return [(g + d + h + b) / 4, d - g, b - h]; });
  const fond = (x, y, c) => plan[c][0] + plan[c][1] * (x / L - 0.5) + plan[c][2] * (y / H - 0.5);
  const proche = new Uint8Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const i = y * L + x; let e = 0; for (let c = 0; c < 3; c++) e += Math.abs(D[i * 3 + c] - fond(x, y, c)); proche[i] = e / 3 < SEUIL ? 1 : 0; }
  // Zones de fond : celle qui touche le bord, et les trous assez grands.
  const vu = new Uint8Array(n), dehors = new Uint8Array(n), pile = new Int32Array(n);
  for (let d = 0; d < n; d++) {
    if (!proche[d] || vu[d]) continue;
    let haut = 0, taille = 0, touche = false; pile[haut++] = d; vu[d] = 1; const zone = [];
    while (haut) { const i = pile[--haut], x = i % L, y = (i / L) | 0; zone.push(i); taille++; if (!x || !y || x === L - 1 || y === H - 1) touche = true; for (const j of [x && i - 1, x < L - 1 && i + 1, y && i - L, y < H - 1 && i + L]) if (j !== false && j !== 0 && proche[j] && !vu[j]) { vu[j] = 1; pile[haut++] = j; } }
    if (touche || taille > n * TROU) for (const i of zone) dehors[i] = 1;
  }
  // L'ombre portée borde l'objet sans être de la couleur du fond : le fond la gagne, sur quelques pixels seulement, tant
  // que le pixel reste plus proche du gris que de l'objet.
  const noir = /-noir/.test(nom), gris = (i) => (D[i * 3] + D[i * 3 + 1] + D[i * 3 + 2]) / 3, G = plan.reduce((t, p) => t + p[0], 0) / 3;
  const ombre = (i) => (noir ? gris(i) > G - 45 : gris(i) < G + 45);
  let front = []; for (let i = 0; i < n; i++) if (dehors[i]) front.push(i);
  for (let pas = 0; pas < OMBRE; pas++) { const suite = []; for (const i of front) { const x = i % L; for (const j of [x ? i - 1 : -1, x < L - 1 ? i + 1 : -1, i - L, i + L]) if (j >= 0 && j < n && !dehors[j] && ombre(j)) { dehors[j] = 1; suite.push(j); } } front = suite; }
  // Seul le plus grand morceau est l'objet : poussières et restes d'ombre partent.
  const etiq = new Int32Array(n); let meilleur = 0, max = 0, k = 0;
  for (let d = 0; d < n; d++) { if (dehors[d] || etiq[d]) continue; k++; let haut = 0, t = 0; pile[haut++] = d; etiq[d] = k; while (haut) { const i = pile[--haut], x = i % L; t++; for (const j of [x ? i - 1 : -1, x < L - 1 ? i + 1 : -1, i - L, i + L]) if (j >= 0 && j < n && !dehors[j] && !etiq[j]) { etiq[j] = k; pile[haut++] = j; } } if (t > max) { max = t; meilleur = k; } }
  const masque = new Float32Array(n); for (let i = 0; i < n; i++) masque[i] = etiq[i] === meilleur ? 1 : 0;
  // Bord adouci, rentré d'un pixel et demi : le mélange avec le gris reste dehors.
  const flou = (m, r) => { const t = new Float32Array(n), s = new Float32Array(n), q = 2 * r + 1; for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { let v = 0; for (let e = -r; e <= r; e++) v += m[y * L + Math.min(L - 1, Math.max(0, x + e))]; t[y * L + x] = v / q; } for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { let v = 0; for (let e = -r; e <= r; e++) v += t[Math.min(H - 1, Math.max(0, y + e)) * L + x]; s[y * L + x] = v / q; } return s; };
  const doux = flou(flou(masque, 1), 1), S = Buffer.alloc(n * 4);
  // Couleur du bord reprise à l'intérieur : moyenne des pixels sûrs du voisinage.
  const sur = flou(masque, 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, a = Math.max(0, Math.min(1, (doux[i] - 0.62) / 0.33)); S[i * 4 + 3] = Math.round(a * 255);
    let r = [D[i * 3], D[i * 3 + 1], D[i * 3 + 2]];
    if (a && sur[i] < 0.999) { let p = 0; const m = [0, 0, 0]; for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= L || Y >= H) continue; const j = Y * L + X; if (sur[j] < 0.999) continue; const w = 1 / (1 + dx * dx + dy * dy); p += w; for (let c = 0; c < 3; c++) m[c] += w * D[j * 3 + c]; } if (p) r = m.map((v) => v / p); }
    for (let c = 0; c < 3; c++) S[i * 4 + c] = Math.round(r[c]);
  }
  return decouper(S, L, H);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(SORTIE, { recursive: true });
  const liste = (await readdir(ENTREE)).filter((f) => f.endsWith(".webp") && (!filtres.length || filtres.some((x) => f.includes(x)))).sort(), vignettes = [];
  for (const f of liste) {
    const png = await (await detourer(ENTREE + f, f)).png().toBuffer(), { width, height } = await sharp(png).metadata();
    await sharp(png).webp({ quality: 92, alphaQuality: 100 }).toFile(`${SORTIE.replace(/\/?$/, "/")}${f}`);
    console.log(f.replace(".webp", ""), width, height);
    vignettes.push(await sharp(png).resize(380, 380, { fit: "contain", background: "#e0218a" }).flatten({ background: "#e0218a" }).toBuffer());
  }
  if (process.env.PLANCHE) { const C = 6; await sharp({ create: { width: 400 * C, height: 400 * Math.ceil(vignettes.length / C), channels: 3, background: "#222" } }).composite(vignettes.map((input, i) => ({ input, left: 400 * (i % C) + 10, top: 400 * ((i / C) | 0) + 10 }))).jpeg({ quality: 88 }).toFile(process.env.PLANCHE); }
}
