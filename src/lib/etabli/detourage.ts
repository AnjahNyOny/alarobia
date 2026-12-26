/**
 * Détourage instantané sur fond uni (sans modèle IA, 0 téléchargement) :
 * détecte la couleur dominante des bords, propage la transparence par remplissage connecté
 * depuis tout le pourtour de l'image, adoucit les bords pour éviter les franges et calcule
 * la boîte utile non transparente. Fonctions pures, testées sans DOM.
 */

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Retire le fond uni connecté aux bords de l'image.
 * @param rgba pixels RGBA (modifiés dans une copie renvoyée).
 * @param tolerance sensibilité de 0 à 100 (30 par défaut : retire un fond blanc ou uni légèrement dégradé).
 */
export function removeSolidBackgroundPixels(rgba: Uint8ClampedArray, width: number, height: number, tolerance = 32): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (width <= 0 || height <= 0) return out;

  const clampedTol = Math.min(100, Math.max(1, tolerance));
  // Distance RGB maximale : ~14 à tolérance 1, ~145 à tolérance 100
  const maxDist = 12 + (clampedTol / 100) * 135;
  const featherOuter = maxDist * 1.25;
  const featherInner = maxDist * 0.72;

  // Échantillonnage des 4 coins + milieux des 4 bords pour tolérer un léger dégradé de fond
  const sampleCoords: [number, number][] = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];
  const seeds: [number, number, number][] = [];
  for (const [sx, sy] of sampleCoords) {
    const o = (sy * width + sx) * 4;
    if (out[o + 3] < 20) continue;
    const r = out[o];
    const g = out[o + 1];
    const b = out[o + 2];
    if (!seeds.some(([sr, sg, sb]) => colorDist(r, g, b, sr, sg, sb) < 18)) {
      seeds.push([r, g, b]);
    }
  }
  // Si les 4 coins sont déjà transparents, inutile d'effacer le sujet
  if (seeds.length === 0) return out;

  // On garde les graines les plus proches de la couleur majoritaire des 4 coins (évite d'absorber un sujet qui touche un bord)
  const cornerColors = sampleCoords.slice(0, 4).map(([sx, sy]) => {
    const o = (sy * width + sx) * 4;
    return [out[o], out[o + 1], out[o + 2]] as [number, number, number];
  });
  let primary = cornerColors[0];
  let bestScore = -1;
  for (const c of cornerColors) {
    let score = 0;
    for (const other of cornerColors) {
      if (colorDist(c[0], c[1], c[2], other[0], other[1], other[2]) < 40) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      primary = c;
    }
  }
  const activeSeeds = seeds.filter((s) => colorDist(s[0], s[1], s[2], primary[0], primary[1], primary[2]) <= Math.max(45, maxDist * 0.7));
  if (activeSeeds.length === 0) activeSeeds.push(primary);

  const distToBg = (o: number) => {
    let min = Infinity;
    const r = out[o];
    const g = out[o + 1];
    const b = out[o + 2];
    for (const [sr, sg, sb] of activeSeeds) {
      const d = colorDist(r, g, b, sr, sg, sb);
      if (d < min) min = d;
    }
    return min;
  };

  const total = width * height;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueue = (idx: number) => {
    if (visited[idx]) return;
    const o = idx * 4;
    if (out[o + 3] < 10 || distToBg(o) <= maxDist) {
      visited[idx] = 1;
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Amorçage sur tout le pourtour
  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueue(y * width);
    enqueue(y * width + (width - 1));
  }

  // Remplissage connecté (4-voisins)
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) enqueue(idx - 1);
    if (x < width - 1) enqueue(idx + 1);
    if (y > 0) enqueue(idx - width);
    if (y < height - 1) enqueue(idx + width);
  }

  // Application de la transparence sur le fond détecté
  for (let i = 0; i < total; i++) {
    if (removed[i]) out[i * 4 + 3] = 0;
  }

  // Adoucissement sur 1 pixel autour de la frontière (réduit les franges blanches autour d'un logo)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (removed[idx]) continue;
      const touchesRemoved =
        (x > 0 && removed[idx - 1]) ||
        (x < width - 1 && removed[idx + 1]) ||
        (y > 0 && removed[idx - width]) ||
        (y < height - 1 && removed[idx + width]);
      if (!touchesRemoved) continue;
      const o = idx * 4;
      const d = distToBg(o);
      if (d < featherOuter) {
        const factor = Math.max(0, Math.min(1, (d - featherInner) / Math.max(1, featherOuter - featherInner)));
        out[o + 3] = Math.round(out[o + 3] * factor);
      }
    }
  }

  return out;
}

/** Boîte englobante des pixels visibles (alpha > 8), avec une petite marge pour ne pas coller aux bords. */
export function opaqueBounds(rgba: Uint8ClampedArray, width: number, height: number, pad = 2) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (rgba[(row + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { x: 0, y: 0, width, height };
  const x0 = Math.max(0, minX - pad);
  const y0 = Math.max(0, minY - pad);
  const x1 = Math.min(width - 1, maxX + pad);
  const y1 = Math.min(height - 1, maxY + pad);
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** Le bord de l'image est-il presque partout de la même couleur ? Sinon, seul le détourage automatique peut en retirer le fond. */
export function fondUni(rgba: Uint8ClampedArray, width: number, height: number): boolean {
  const bord: number[] = [];
  for (let x = 0; x < width; x++) bord.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) bord.push(y * width, y * width + width - 1);
  const mediane = [0, 1, 2].map((canal) => bord.map((i) => rgba[i * 4 + canal]).sort((a, b) => a - b)[bord.length >> 1]);
  const proches = bord.filter((i) => rgba[i * 4 + 3] < 20 || colorDist(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], mediane[0], mediane[1], mediane[2]) < 40);
  return proches.length >= bord.length * 0.85;
}
