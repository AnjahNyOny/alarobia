/**
 * De quoi composer un dessin : déplacer, tourner, retourner et répéter un tracé SVG. Données pures, comme `dessins.ts`.
 * Les tracés lus ici s'écrivent en commandes absolues M, L, H, V, C, Q, A et Z ; le résultat n'emploie que M, L, C, Q, A, Z.
 */

const n = (x: number) => Math.round(x * 100) / 100;

export type Pose = { x?: number; y?: number; echelle?: number; /** En degrés. */ angle?: number; /** Retourné de gauche à droite avant d'être tourné. */ miroir?: boolean };

const NOMBRES = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7, Z: 0 } as const;

/** Le tracé, agrandi autour de (0, 0), retourné, tourné, puis posé en (x, y). */
export function placer(trace: string, { x = 0, y = 0, echelle = 1, angle = 0, miroir = false }: Pose): string {
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const sens = miroir ? -1 : 1;
  const point = (px: number, py: number) => {
    const [a, b] = [px * echelle * sens, py * echelle];
    return `${n(x + a * cos - b * sin)} ${n(y + a * sin + b * cos)}`;
  };
  let [cx, cy] = [0, 0];
  let sortie = "";
  for (const [, lettre, suite] of trace.matchAll(/([MLHVCQAZ])([^MLHVCQAZ]*)/g)) {
    const cle = lettre as keyof typeof NOMBRES;
    const valeurs = (suite.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (cle === "Z") {
      sortie += "Z";
      continue;
    }
    const pas = NOMBRES[cle];
    for (let i = 0; i + pas <= valeurs.length; i += pas) {
      const v = valeurs.slice(i, i + pas);
      if (cle === "A") {
        [cx, cy] = [v[5], v[6]];
        // Un cercle n'a pas d'inclinaison, et le calcul du fil (etabli/fil.ts) refuse les ellipses penchées.
        sortie += `A${n(v[0] * echelle)} ${n(v[1] * echelle)} ${v[0] === v[1] ? 0 : n(v[2] * sens + angle)} ${v[3]} ${miroir ? 1 - v[4] : v[4]} ${point(cx, cy)}`;
        continue;
      }
      if (cle === "H") cx = v[0];
      else if (cle === "V") cy = v[0];
      else [cx, cy] = v.slice(-2);
      if (cle === "C" || cle === "Q") sortie += cle + Array.from({ length: pas / 2 }, (_, k) => point(v[k * 2], v[k * 2 + 1])).join(" ");
      else sortie += (cle === "M" && i === 0 ? "M" : "L") + point(cx, cy);
    }
  }
  return sortie;
}

/** Le même tracé à plusieurs places. */
export const repeter = (trace: string, poses: readonly Pose[]) => poses.map((p) => placer(trace, p)).join("");
/** Un tracé et son reflet de part et d'autre de la verticale `axe`. */
export const symetrique = (trace: string, axe = 50) => trace + placer(trace, { x: 2 * axe, miroir: true });

/** Cercle. Tous les tracés tournent dans le même sens : réunis, ils s'ajoutent. `trou` le parcourt à l'envers. */
export const rond = (x: number, y: number, r: number, trou = false) => {
  const sens = trou ? 0 : 1;
  return `M${n(x - r)} ${n(y)}A${r} ${r} 0 1 ${sens} ${n(x + r)} ${n(y)}A${r} ${r} 0 1 ${sens} ${n(x - r)} ${n(y)}Z`;
};

/** Feuille pointue, couchée depuis (0, 0) vers la droite. `trou` : parcourue à l'envers, pour évider une nervure. */
export const feuille = (longueur: number, largeur: number, trou = false) => {
  const l = trou ? -largeur : largeur;
  return `M0 0C${n(longueur * 0.25)} ${n(-l * 0.72)} ${n(longueur * 0.7)} ${n(-l * 0.72)} ${longueur} 0C${n(longueur * 0.7)} ${n(l * 0.72)} ${n(longueur * 0.25)} ${n(l * 0.72)} 0 0Z`;
};

/** Point à `rayon` de (x, y), à cet angle en degrés. */
export const autour = (x: number, y: number, rayon: number, angle: number) => ({ x: x + rayon * Math.cos((angle * Math.PI) / 180), y: y + rayon * Math.sin((angle * Math.PI) / 180) });
/** `combien` valeurs régulières de `de` à `a`. */
export const suite = (combien: number, de: number, a: number) => Array.from({ length: combien }, (_, i) => (combien < 2 ? de : de + ((a - de) * i) / (combien - 1)));
