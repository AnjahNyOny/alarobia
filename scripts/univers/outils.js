// Outils de tracé des designs « univers » : tout est dessiné par le code, aucune image reprise.
import { ajusterBoite, POLICES_UNIVERS, TEXTES_UNIVERS } from "./textes.js";
export const alea = (g) => () => ((g = (g * 1664525 + 1013904223) >>> 0) / 4294967296);
export const n1 = (v) => Math.round(v * 10) / 10;
export const poly = (pts, attr) => `<polygon points="${pts.map((p) => p.map(n1).join(",")).join(" ")}" ${attr}/>`;
export const trace = (d, attr) => `<path d="${d}" ${attr}/>`;
export const f = (c) => `fill="${c}"`;
export const s = (c, w = 4, plus = "") => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${plus}`;
export const cercle = (x, y, r, attr) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" ${attr}/>`;
export const rect = (x, y, w, h, attr) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" ${attr}/>`;
export const g = (t, c) => `<g transform="${t}">${c}</g>`;
/** Dessine une moitié et son reflet. Une forme qui part de l'axe et y revient n'est pas fermée : sinon son contour ferait une couture au milieu. */
export const miroir = (c, cx = 0) => {
  const m = c.replace(/d="M0,([^MZ]*?)(H0|([ ,CLQ])0,(-?[\d.]+))Z"/g, (_, corps, fin, sep, y) => `d="M-1,${corps}${fin === "H0" ? "H-1" : `${sep}-1,${y}`}"`);
  return `${m}<g transform="translate(${2 * cx},0) scale(-1,1)">${m}</g>`;
};

/** Courbe lisse qui passe par des points. */
export function lisse(p, fermee = false) {
  const n = p.length, at = (i) => (fermee ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${p[0].map(n1)}`;
  for (let i = 0; i < (fermee ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)},${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)},${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])},${n1(c[1])}`;
  }
  return d + (fermee ? "Z" : "");
}
/** Points régulièrement espacés d'une courbe lisse. */
export function echantillon(p, pas = 14) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", lisse(p));
  const L = el.getTotalLength(), n = Math.max(2, Math.round(L / pas));
  return Array.from({ length: n + 1 }, (_, i) => { const q = el.getPointAtLength((L * i) / n); return [q.x, q.y]; });
}
/** Ruban d'épaisseur variable le long d'une courbe : renvoie bords et normales. */
export function ruban(p, largeur, pas = 14) {
  const q = echantillon(p, pas), n = q.length - 1, G = [], D = [], N = [];
  q.forEach(([x, y], i) => {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = largeur(i / n) / 2;
    N.push([nx, ny, w]); G.push([x + nx * w, y + ny * w]); D.push([x - nx * w, y - ny * w]);
  });
  return { axe: q, G, D, N, d: `${lisse(G)}L${lisse(D.toReversed()).slice(1)}Z` };
}
export function rayons(cx, cy, r, n, attr, r0 = 0, part = 0.5, dephase = 0) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = ((i + dephase) / n) * 2 * Math.PI, b = a + (part * 2 * Math.PI) / n;
    d += `M${n1(cx + r0 * Math.cos(a))},${n1(cy + r0 * Math.sin(a))}L${n1(cx + r * Math.cos(a))},${n1(cy + r * Math.sin(a))}L${n1(cx + r * Math.cos(b))},${n1(cy + r * Math.sin(b))}L${n1(cx + r0 * Math.cos(b))},${n1(cy + r0 * Math.sin(b))}Z`;
  }
  return trace(d, attr);
}
/** Trame de points : `v(x, y)` entre 0 et 1 donne la taille du point. */
export function trame(x, y, w, h, pas, v, attr) {
  let d = "";
  for (let j = 0, yy = y; yy <= y + h; j++, yy += pas * 0.866) for (let xx = x + (j % 2 ? pas / 2 : 0); xx <= x + w; xx += pas) {
    const r = Math.max(0, Math.min(1, v(xx, yy))) * pas * 0.62;
    if (r > pas * 0.07) d += `M${n1(xx - r)},${n1(yy)}a${n1(r)},${n1(r)} 0 1,0 ${n1(2 * r)},0a${n1(r)},${n1(r)} 0 1,0 ${n1(-2 * r)},0`;
  }
  return trace(d, attr);
}
/** Traits de vitesse vers un centre. */
export function vitesse(cx, cy, r0, r1, n, graine, attr) {
  const a = alea(graine); let d = "";
  for (let i = 0; i < n; i++) {
    const t = (i / n + a() * 0.008) * 2 * Math.PI, e = 0.002 + a() * 0.011, r = r0 * (0.85 + a() * 0.5);
    d += `M${n1(cx + r * Math.cos(t))},${n1(cy + r * Math.sin(t))}L${n1(cx + r1 * Math.cos(t - e))},${n1(cy + r1 * Math.sin(t - e))}L${n1(cx + r1 * Math.cos(t + e))},${n1(cy + r1 * Math.sin(t + e))}Z`;
  }
  return trace(d, attr);
}
export function etoile(x, y, R, r, n, attr, rot = -90) {
  return poly(Array.from({ length: 2 * n }, (_, i) => { const a = ((rot + (i * 180) / n) * Math.PI) / 180, k = i % 2 ? r : R; return [x + k * Math.cos(a), y + k * Math.sin(a)]; }), attr);
}
/** Éclat à quatre branches. */
export const eclat = (x, y, r, attr, k = 0.13) => trace(`M${x},${y - r}Q${x + r * k},${y - r * k} ${x + r * 0.72},${y}Q${x + r * k},${y + r * k} ${x},${y + r}Q${x - r * k},${y + r * k} ${x - r * 0.72},${y}Q${x - r * k},${y - r * k} ${x},${y - r}Z`, attr);
/** Texte ajusté à une boîte par son encre (voir `ajuster`). `etire` : déformation permise. */
export const boite = (t, police, x, y, w, h, attr, { etire = 1.5, a = "mm", plus = "", graisse = 400 } = {}) =>
  `<g data-boite="${[x, y, w, h].join(" ")}" data-etire="${etire}" data-ancre="${a}"><text font-family="'${police}'" font-weight="${graisse}" font-size="100" style="${plus}" ${attr}>${t}</text></g>`;
export const txt = (t, x, y, taille, police, attr = "", ancre = "middle") => `<text x="${x}" y="${y}" font-size="${taille}" font-family="'${police}'" text-anchor="${ancre}" ${attr}>${t}</text>`;
/** Texte vertical, un signe sous l'autre. */
export const vertical = (t, x, y, taille, police, attr, pas = 1.04) => [...t].map((c, i) => (c === "ー" ? `<text transform="translate(${x + taille * 0.0},${y + i * taille * pas - taille * 0.36}) rotate(90)" font-size="${taille}" font-family="'${police}'" text-anchor="middle" dominant-baseline="central" ${attr}>${c}</text>` : txt(c, x, y + i * taille * pas, taille, police, attr))).join("");
export function codeBarres(x, y, w, h, graine, attr) {
  const a = alea(graine); let d = "";
  for (let p = x; p < x + w; ) { const l = 2 + Math.floor(a() * 4) * 2; if (p + l > x + w) break; d += `M${p},${y}h${l}v${h}h${-l}Z`; p += l + 2 + Math.floor(a() * 3) * 2; }
  return trace(d, attr);
}
/** Usure de sérigraphie : petits manques dans l'encre. `fort` : 0 à 1. */
export const usure = (id, fort = 0.4, freq = 0.08, graine = 3) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq * 2.2}" numOctaves="5" seed="${graine}" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 ${11.1 + (1 - fort) * 1.8}" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

/** Un texte que le client peut changer, décrit dans textes.js et écrit ici avec son exemple. */
function texteSVG(t, id) {
  const { famille: police, graisse } = POLICES_UNIVERS[t.police];
  return t.passes.map((p, i) => {
    let encre = p.encre, defs = "";
    if (typeof encre !== "string") {
      defs = `<defs><linearGradient id="${id}-${i}" x1="0" y1="0" x2="0" y2="1">${encre.arrets.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient></defs>`;
      encre = `url(#${id}-${i})`;
    }
    const attr = `fill="${encre}"${p.contour ? ` stroke="${p.contour}" stroke-width="${p.epaisseur}" paint-order="stroke"${p.rond ? ' stroke-linejoin="round"' : ""}` : ""}`;
    if (t.boite) { const [x, y, w, h] = t.boite; return defs + boite(t.exemple, police, x, y + (p.dy ?? 0), w, h, attr, { etire: t.etire, a: t.ancre, graisse, plus: t.approche ? `letter-spacing:${t.approche}px` : "" }); }
    if (t.ligne) return txt(t.exemple, t.ligne.x, t.ligne.y, t.ligne.taille, police, attr, "start");
    if (t.colonne) return vertical(t.exemple, t.colonne.x, t.colonne.y, t.colonne.taille, police, attr, t.colonne.pas);
    const { x, y, rayon: r, sens, taille, longueur } = t.arc;
    return `<path id="${id}-arc" d="M${x - r},${y}A${r},${r} 0 0,${sens > 0 ? 1 : 0} ${x + r},${y}" fill="none"/><text font-family="'${police}'" font-weight="${graisse}" font-size="${taille}" ${attr}><textPath href="#${id}-arc" startOffset="50%" text-anchor="middle" textLength="${longueur}" lengthAdjust="spacingAndGlyphs">${t.exemple}</textPath></text>`;
  }).join("");
}
/**
 * Textes modifiables d'un design : `t(0)`, `t(1)`… et `t.derive(0)` pour ceux qui en découlent. Vides quand on fabrique
 * une couche du dessin : L'établi les peint lui-même. `couche` : "dessous" (le dessin sans ces textes), "dessus" (ce qui
 * passe devant eux) ; absente, le dessin est complet.
 */
export function textes(cle, couche) {
  const d = TEXTES_UNIVERS[cle];
  const t = (i) => (couche ? "" : texteSVG(d.textes[i], `t${i}`));
  t.derive = (i) => (couche ? "" : texteSVG(d.derives[i], `d${i}`));
  return t;
}

export function ajuster(racine) {
  const c = document.createElement("canvas").getContext("2d");
  for (const el of racine.querySelectorAll("[data-boite]")) {
    const [x, y, w, h] = el.dataset.boite.split(" ").map(Number), t = el.firstElementChild, st = getComputedStyle(t);
    c.font = `${st.fontStyle} ${st.fontWeight} 100px ${st.fontFamily}`; c.letterSpacing = st.letterSpacing === "normal" ? "0px" : st.letterSpacing;
    const m = c.measureText(t.textContent), iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const { sx, sy, x: X, y: Y } = ajusterBoite(iw, ih, [x, y, w, h], Number(el.dataset.etire), el.dataset.ancre);
    el.setAttribute("transform", `translate(${X + m.actualBoundingBoxLeft * sx},${Y + m.actualBoundingBoxAscent * sy}) scale(${sx},${sy})`);
  }
}
