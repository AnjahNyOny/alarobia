// Pose un dessin sur la photo d'un objet : couleur du tissu, plis dans l'encre, courbe des objets ronds, broderie, fond de studio.
const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.round(l); c.height = Math.round(h); return [c, c.getContext("2d", { willReadFrequently: true })]; };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const charger = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error(src)); i.src = src; });

function broder(source, pas) {
  const { width: l, height: h } = source, [c, g] = toile(l, h);
  g.drawImage(source, 0, 0); g.globalCompositeOperation = "source-atop";
  const fil = (y, k, e) => { g.strokeStyle = k; g.lineWidth = e; g.beginPath(); g.moveTo(0, y); g.lineTo(l, y - l * 0.32); g.stroke(); };
  g.setLineDash([pas * 9, pas * 0.55]);
  for (let y = 0, i = 0; y < h + l * 0.4; y += pas, i++) { g.lineDashOffset = (i % 3) * pas * 3.2; fil(y, "rgba(0,0,0,.26)", pas * 0.34); fil(y + pas * 0.5, `rgba(255,255,255,${i % 2 ? 0.26 : 0.15})`, pas * 0.36); }
  g.setLineDash([]);
  const bord = (d, k) => { const [t, tg] = toile(l, h); tg.fillStyle = k; tg.fillRect(0, 0, l, h); tg.globalCompositeOperation = "destination-out"; tg.drawImage(source, d, d); tg.globalCompositeOperation = "destination-in"; tg.drawImage(source, 0, 0); g.drawImage(t, 0, 0); };
  bord(-pas * 0.9, "rgba(0,0,0,.35)"); bord(pas * 0.7, "rgba(255,255,255,.35)");
  return c;
}

export async function maquette({ photo: src, dessin, corps, couleur = "#ffffff", zone, courbe = 0, rond = false, symetrie = 0, enroule = 0.8, broderie = 0, fixe = false, fond = ["#eee", "#ddd"], taille = 0.8, format = [1600, 1800], pli = 1, dy = 0 }) {
  const brute = await charger(src), art = await charger(dessin);
  // `symetrie` : part du haut dont la moitié droite, mal détourée, est refaite en miroir de la gauche.
  const [photo, og] = toile(brute.width, brute.height); og.drawImage(brute, 0, 0);
  if (symetrie) { const w = photo.width / 2, h = photo.height * symetrie; og.clearRect(w, 0, w, h); og.save(); og.translate(photo.width, 0); og.scale(-1, 1); og.drawImage(brute, 0, 0, w, h, 0, 0, w, h); og.restore(); }
  const [FW, FH] = format, ech = Math.min((FW * taille) / photo.width, (FH * taille) / photo.height);
  const L = Math.round(photo.width * ech), H = Math.round(photo.height * ech);
  // Photo agrandie, bord rogné de deux pixels d'origine : le détourage laisse un liseré gris.
  const [pc, pg] = toile(L, H); pg.imageSmoothingQuality = "high"; pg.drawImage(photo, 0, 0, L, H);
  const [, bg] = toile(L, H); bg.filter = `blur(${ech * 1.1}px)`; bg.drawImage(photo, 0, 0, L, H);
  const [, fg] = toile(L, H); fg.filter = `blur(${ech * 3.2}px)`; fg.drawImage(pc, 0, 0);
  const P = pg.getImageData(0, 0, L, H), D = P.data, B = bg.getImageData(0, 0, L, H).data, F = fg.getImageData(0, 0, L, H).data;
  const n = L * H, lum = new Float32Array(n), flou = new Float32Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const k = i * 4; lum[i] = (D[k] * 0.3 + D[k + 1] * 0.59 + D[k + 2] * 0.11) / 255; flou[i] = (F[k] * 0.3 + F[k + 1] * 0.59 + F[k + 2] * 0.11) / 255;
    if (D[k + 3] > 250) hist[Math.round(lum[i] * 255)]++;
  }
  let tot = 0, cum = 0, ref = 1; hist.forEach((v) => (tot += v)); for (let v = 0; v < 256; v++) { cum += hist[v]; if (cum > tot * 0.6) { ref = v / 255; break; } }
  // Dessin posé à plat, puis broderie ou courbe.
  let [ac, ag] = toile(L, H); ag.imageSmoothingQuality = "high";
  const [zx, zy, zl] = zone, l = zl * L, h = (l * art.height) / art.width, x0 = zx * L, y0 = zy * H;
  if (rond) {
    // Cylindre : les colonnes se resserrent vers les bords et suivent la courbe.
    for (let x = 0; x < l; x++) { const u = (2 * (x + 0.5)) / l - 1, a = Math.asin(u * enroule) / Math.asin(enroule), sx = ((a + 1) / 2) * art.width; ag.drawImage(art, Math.min(art.width - 2, sx), 0, 1.5, art.height, x0 + x, y0 + courbe * H * (1 - u * u), 1.6, h); }
  } else ag.drawImage(art, x0, y0, l, h);
  if (broderie) ac = broder(ac, broderie); ag = ac.getContext("2d");
  const A = ag.getImageData(0, 0, L, H).data;
  const [, mg] = toile(L, H); mg.beginPath(); (corps ?? [[0, 0], [1, 0], [1, 1], [0, 1]]).forEach(([x, y]) => mg.lineTo(x * L, y * H)); mg.fill();
  const M = mg.getImageData(0, 0, L, H).data;
  const C = hex(couleur), clair = (C[0] * 0.3 + C[1] * 0.59 + C[2] * 0.11) / 255, sombre = 1 - clair, dep = fixe || rond ? 0 : 55 * pli * (ech / 2.5);
  const encre = [0, 0, 0]; let g0 = 12345; const bruit = () => ((g0 = (g0 * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, k = i * 4; if (!D[k + 3]) continue;
    const m = M[k + 3] / 255, r = lum[i] / ref;
    // Tissu foncé : le relief est accentué, sinon les plis disparaissent.
    const om = Math.max(0.2 + 0.4 * sombre, 1 + (r - 1) * (1 + 2.6 * sombre)) , lu = sombre * Math.max(0, r - 0.93) * 60;
    let R = [0, 1, 2].map((c) => { const teinte = fixe || couleur === "#ffffff" ? D[k + c] : C[c] * om + lu + bruit() * 5 * sombre; return D[k + c] * (1 - m) + teinte * m; });
    const gx = x > 3 && x < L - 4 ? flou[i + 3] - flou[i - 3] : 0, gy = y > 3 && y < H - 4 ? flou[i + 3 * L] - flou[i - 3 * L] : 0;
    const ax = Math.max(0, Math.min(L - 1.001, x + gx * dep)), ay = Math.max(0, Math.min(H - 1.001, y + gy * dep)), ix = Math.floor(ax), iy = Math.floor(ay), tx = ax - ix, ty = ay - iy, q = (iy * L + ix) * 4;
    // Entre quatre pixels voisins, couleurs pondérées par l'opacité : le dessin suit les plis sans bords en escalier.
    const poids = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty], pos = [q, q + 4, q + 4 * L, q + 4 * L + 4]; let sa = 0; encre[0] = encre[1] = encre[2] = 0;
    for (let v = 0; v < 4; v++) { const o = (poids[v] * A[pos[v] + 3]) / 255; if (!o) continue; sa += o; for (let j = 0; j < 3; j++) encre[j] += o * A[pos[v] + j]; }
    const a = sa * (rond || fixe ? 1 : 0.965);
    if (a) { const e = fixe ? 0.86 + 0.14 * Math.min(1.3, r) : Math.max(0.45, Math.min(1.08, 1 + (r - 1) * (rond ? 0.95 : 1.25))), v = rond || fixe ? 0 : bruit() * 9; R = R.map((c, j) => c * (1 - a) + Math.min(255, (encre[j] / sa) * e + v) * a); }
    D[k] = R[0]; D[k + 1] = R[1]; D[k + 2] = R[2];
    D[k + 3] = Math.max(0, Math.min(255, (B[k + 3] - 165) * 3.2)) * (D[k + 3] / 255);
  }
  pg.putImageData(P, 0, 0);
  const [c, g] = toile(FW, FH), px = (FW - L) / 2, py = (FH - H) / 2 + dy * FH;
  const d = g.createRadialGradient(FW * 0.42, FH * 0.36, 0, FW * 0.5, FH * 0.5, FH * 0.78); d.addColorStop(0, fond[0]); d.addColorStop(1, fond[1]); g.fillStyle = d; g.fillRect(0, 0, FW, FH);
  // Ombres : une large et douce, une courte au contact.
  for (const [ox, oy, fl, al] of [[34, 60, 60, 0.3], [8, 14, 14, 0.28]]) { const [t, tg] = toile(L, H); tg.drawImage(pc, 0, 0); tg.globalCompositeOperation = "source-in"; tg.fillStyle = "#0b0714"; tg.fillRect(0, 0, L, H); g.save(); g.globalAlpha = al; g.filter = `blur(${fl}px)`; g.drawImage(t, px + ox, py + oy); g.restore(); }
  g.drawImage(pc, px, py);
  return c.toDataURL("image/png");
}
