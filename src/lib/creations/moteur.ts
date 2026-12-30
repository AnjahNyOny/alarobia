import { CREATIONS, type Calque, type CalqueTexte, type CleCreation, type Creation } from "./creations";
import { DESSINS, FORMES, TRESSAGES, type CleTressage, type Couche } from "./dessins";
import { seBrode } from "./faces";
import { hauteurPour, TOUS_OBJETS, vueDe, zoneUtile, type CleToutObjet, type FaceObjet } from "./objets";
import { chargerPolices, policeCanevas, policesDe } from "./polices";
import { reliefDe } from "./relief";
import type { TailleUnivers } from "./univers";

/**
 * Moteur des créations : dessine un objet (photo détourée) avec ses textes, formes, dessins et photos, imprimés ou
 * brodés, et son tressage. Sert à fabriquer les images du site (scripts/creations.mjs) et à les refaire dans le
 * navigateur avec un autre prénom.
 *
 * Il ne touche au navigateur qu'au moment de peindre, mais il pèse : dans une page, le charger par `import()`.
 */

type Toile = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D };
type Images = ReadonlyMap<string, HTMLImageElement>;

/** Taille du dessin : largeur en pixels CSS, et pixels réels par pixel CSS (1 par défaut). */
export type Sortie = { largeur: number; densite?: number };
export type Demande = {
  objet: CleToutObjet;
  face?: FaceObjet;
  /** Hauteur sur largeur de la surface imprimable mesurée par le vendeur ; à défaut, celle de la photo. */
  rapport?: number;
  /** Une création du site, ou une création composée par un client. */
  creation: CleCreation | Creation;
  /**
   * Prénom écrit à la place des « @ ». L'appelant fournit le texte de repli (« Votre nom ») : vide, rien n'est écrit.
   * Absent : le texte est celui d'un client, un « @ » y est une lettre comme une autre.
   */
  nom?: string;
  /** Couleur de l'objet, en hexadécimal ; blanc par défaut. */
  couleur?: string;
};

const RADIAN = Math.PI / 180;

function toile(largeur: number, hauteur: number): Toile {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(largeur));
  canvas.height = Math.max(1, Math.round(hauteur));
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Canevas 2D indisponible");
  return { canvas, g };
}

// ---------------------------------------------------------------- Images

const images = new Map<string, Promise<HTMLImageElement>>();

/** Charge une image une seule fois. Un échec n'est pas retenu : le dessin suivant réessaie. */
function chargerImage(source: string): Promise<HTMLImageElement> {
  const connue = images.get(source);
  if (connue) return connue;
  const chargement = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      images.delete(source);
      reject(new Error(`Image introuvable : ${source}`));
    };
    image.src = source;
  });
  images.set(source, chargement);
  return chargement;
}

/** Peintre des designs « univers », avec leurs textes : chargé seulement quand une création en contient un. */
let univers: typeof import("./moteur-univers") | undefined;

async function preparer(creation: Creation, nom: Nom, autres: string[] = [], taille: TailleUnivers = "ecran"): Promise<Images> {
  const designs = creation.calques.filter((c) => c.type === "univers");
  if (designs.length) univers ??= await import("./moteur-univers");
  const sources = [...new Set([...autres, ...creation.calques.flatMap((c) => (c.type === "photo" ? [c.source] : c.type === "univers" ? univers!.sourcesUnivers(c, taille) : []))])];
  const textes = creation.calques.flatMap((c) => (c.type === "texte" ? [ecrit(c, nom)] : [])).join("");
  const [chargees] = await Promise.all([Promise.all(sources.map(chargerImage)), chargerPolices(policesDe(creation), textes), ...designs.map((c) => univers!.chargerUnivers(c))]);
  return new Map(sources.map((source, i) => [source, chargees[i]]));
}

// ---------------------------------------------------------------- Calques

const traces = new Map<Couche | string, Path2D>();

function chemin(forme: string): Path2D {
  let trace = traces.get(forme);
  if (!trace) traces.set(forme, (trace = new Path2D(forme)));
  return trace;
}

function cheminCouche(couche: Couche): Path2D {
  let trace = traces.get(couche);
  if (!trace) {
    trace = new Path2D();
    const source = new Path2D(couche.trace);
    const matrices = couche.tours
      ? couche.tours.map((angle) => new DOMMatrix().translate(50, 50).rotate(angle).translate(-50, -50))
      : [new DOMMatrix(couche.matrice ? [...couche.matrice] : undefined)];
    for (const matrice of matrices) trace.addPath(source, matrice);
    traces.set(couche, trace);
  }
  return trace;
}

type Nom = string | undefined;
// Une fonction : dans une chaîne de remplacement, « $& » écrit par un visiteur serait interprété.
const ecrit = (calque: CalqueTexte, nom: Nom) => (nom === undefined ? calque.texte : calque.texte.replaceAll("@", () => nom.trim())).trim();

let mesure: CanvasRenderingContext2D | undefined;

/** Place d'un calque dans la zone d'impression : centre, taille et rotation, en pixels de la zone. */
export type Boite = { cx: number; cy: number; largeur: number; hauteur: number; rotation: number; /** Corps d'un texte, une fois réduit à la place qu'il a. */ corps?: number };
type BoiteTexte = Boite & { corps: number; mot: string; montee: number; descente: number };

function boiteTexte(calque: CalqueTexte, L: number, H: number, nom: Nom): BoiteTexte {
  mesure ??= toile(1, 1).g;
  mesure.font = policeCanevas(calque.police, 100);
  const mot = ecrit(calque, nom);
  const m = mesure.measureText(mot || " ");
  const large = Math.max(1, m.width) / 100;
  const rotation = calque.rotation ?? 0;
  const couche = Math.abs(rotation) > 45 && Math.abs(rotation) < 135;
  const place = ((couche ? H : L) * (calque.largeurMax ?? 98) * (calque.arc ? 0.92 : 1)) / 100;
  const corps = Math.min((H * calque.taille) / 100, place / large);
  const montee = (m.actualBoundingBoxAscent * corps) / 100;
  const descente = (m.actualBoundingBoxDescent * corps) / 100;
  const largeur = large * corps;
  const hauteur = montee + descente + (Math.abs(calque.arc ?? 0) / 100) * largeur * 0.42;
  return { cx: (L * calque.x) / 100, cy: (H * calque.y) / 100, largeur, hauteur, rotation, corps, mot, montee, descente };
}

/** Boîte d'un calque dans une zone `L` × `H`. `image` : celle d'une photo « libre » ou les mesures d'un design, pour leurs proportions. */
export function boite(calque: Calque, L: number, H: number, nom: Nom, image?: { width: number; height: number }): Boite {
  if (calque.type === "texte") return boiteTexte(calque, L, H, nom);
  const largeur = (L * calque.taille) / 100;
  const hauteur = ((calque.type === "photo" && calque.decoupe === "libre") || calque.type === "univers") && image ? (largeur * image.height) / image.width : largeur;
  return { cx: (L * calque.x) / 100, cy: (H * calque.y) / 100, largeur, hauteur, rotation: calque.rotation ?? 0 };
}

function dessinerTexte(g: CanvasRenderingContext2D, calque: CalqueTexte, b: BoiteTexte) {
  if (!b.mot) return;
  g.font = policeCanevas(calque.police, b.corps);
  g.textAlign = "center";
  g.lineJoin = "round";
  g.fillStyle = calque.couleur;
  if (calque.contour) {
    g.strokeStyle = calque.contour;
    g.lineWidth = (b.corps * (calque.epaisseur ?? 14)) / 100;
  }
  const milieu = (b.montee - b.descente) / 2;
  const ecrire = (tracer: (texte: string, x: number, y: number) => void) => {
    if (!calque.arc) return tracer(b.mot, 0, milieu);
    // Texte en arc : chaque lettre est posée et tournée le long d'un cercle.
    const sens = Math.sign(calque.arc);
    const angle = (Math.abs(calque.arc) / 100) * Math.PI;
    const rayon = b.largeur / angle;
    const decalage = (sens * (rayon - rayon * Math.cos(angle / 2))) / 2;
    let position = -b.largeur / 2;
    for (const lettre of b.mot) {
      const large = g.measureText(lettre).width;
      const a = (position + large / 2) / rayon;
      g.save();
      g.translate(rayon * Math.sin(a), sens * (rayon - rayon * Math.cos(a)) - decalage + milieu);
      g.rotate(a * sens);
      tracer(lettre, 0, 0);
      g.restore();
      position += large;
    }
  };
  // Tout le contour d'abord, pour qu'il ne morde pas sur la lettre voisine.
  if (calque.contour) ecrire((t, x, y) => g.strokeText(t, x, y));
  ecrire((t, x, y) => g.fillText(t, x, y));
}

function dessinerCalque(g: CanvasRenderingContext2D, calque: Calque, L: number, H: number, nom: Nom, chargees: Images, tailleUnivers: TailleUnivers = "ecran") {
  const image = calque.type === "photo" ? chargees.get(calque.source) : undefined;
  const b = calque.type === "texte" ? boiteTexte(calque, L, H, nom) : boite(calque, L, H, nom, image);
  g.save();
  g.translate(b.cx, b.cy);
  g.rotate(b.rotation * RADIAN);
  if (calque.type === "texte") {
    dessinerTexte(g, calque, b as BoiteTexte);
    g.restore();
    return;
  }
  if (calque.type === "univers") {
    univers?.dessinerUnivers(g, calque, b.largeur, tailleUnivers, chargees);
    g.restore();
    return;
  }
  // Formes, dessins et photos s'écrivent dans un carré de 100 × 100.
  g.translate(-b.largeur / 2, -b.hauteur / 2);
  g.scale(b.largeur / 100, b.largeur / 100);
  g.lineJoin = "round";
  if (calque.type === "forme") {
    const trace = chemin(FORMES[calque.forme]);
    g.fillStyle = calque.couleur;
    g.fill(trace);
    if (calque.contour) {
      g.strokeStyle = calque.contour;
      g.lineWidth = calque.epaisseur ?? 5;
      g.stroke(trace);
    }
  } else if (calque.type === "dessin") {
    const { couleur } = calque;
    const couches: readonly Couche[] = DESSINS[calque.dessin];
    couches.forEach((couche, i) => {
      g.fillStyle = couleur ?? couche.couleur;
      // En une seule teinte, une couche sur deux est plus claire ; pas celles d'un dessin à une seule encre.
      g.globalAlpha = couleur && i % 2 && couche.couleur !== couches[0].couleur ? 0.55 : 1;
      g.fill(cheminCouche(couche));
    });
  } else if (image) {
    if (calque.decoupe === "libre") {
      g.drawImage(image, 0, 0, 100, (100 * b.hauteur) / b.largeur);
    } else {
      const trace = chemin(FORMES[calque.decoupe]);
      if (calque.contour) {
        g.strokeStyle = calque.contour;
        g.lineWidth = 9;
        g.stroke(trace);
      }
      g.clip(trace);
      const echelle = Math.max(100 / image.width, 100 / image.height);
      const [l, h] = [image.width * echelle, image.height * echelle];
      g.drawImage(image, (100 - l) / 2, (100 - h) / 2, l, h);
    }
  }
  g.restore();
}

// ---------------------------------------------------------------- Matières

/** Broderie : fils obliques et relief du bord. `pas` : écart entre deux fils, en pixels. */
function broder(source: HTMLCanvasElement, pas: number): HTMLCanvasElement {
  const { width: l, height: h } = source;
  const { canvas, g } = toile(l, h);
  g.drawImage(source, 0, 0);
  g.globalCompositeOperation = "source-atop";
  const pente = -0.32;
  const fil = (y: number, couleur: string, epaisseur: number) => {
    g.strokeStyle = couleur;
    g.lineWidth = epaisseur;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(l, y + l * pente);
    g.stroke();
  };
  g.setLineDash([pas * 9, pas * 0.55]);
  for (let y = -l * 0.4, i = 0; y < h + l * 0.4; y += pas, i++) {
    g.lineDashOffset = (i % 3) * pas * 3.2;
    fil(y, "rgba(0,0,0,.30)", pas * 0.34);
    fil(y + pas * 0.5, `rgba(255,255,255,${i % 2 ? 0.3 : 0.18})`, pas * 0.36);
  }
  g.setLineDash([]);
  const bord = (decalage: number, couleur: string) => {
    const t = toile(l, h);
    t.g.fillStyle = couleur;
    t.g.fillRect(0, 0, l, h);
    t.g.globalCompositeOperation = "destination-out";
    t.g.drawImage(source, decalage, decalage);
    t.g.globalCompositeOperation = "destination-in";
    t.g.drawImage(source, 0, 0);
    g.drawImage(t.canvas, 0, 0);
  };
  bord(-pas * 0.9, "rgba(0,0,0,.30)");
  bord(pas * 0.7, "rgba(255,255,255,.38)");
  return canvas;
}

/** Tressage du harona, en losanges de demi-largeur `u`. */
function tresser(g: CanvasRenderingContext2D, L: number, H: number, cle: CleTressage, u: number) {
  const [trame, brin, accent] = TRESSAGES[cle];
  g.fillStyle = trame;
  g.fillRect(0, 0, L, H);
  const h = u * 1.2;
  for (let j = 0; j * h < H + h; j++) {
    for (let i = j % 2; i * u < L + u; i += 2) {
      const [x, y] = [i * u, j * h];
      const croise = ((i + j) / 2) % 6 === 0 || ((i - j) / 2) % 6 === 0;
      g.fillStyle = croise ? accent : brin;
      g.beginPath();
      g.moveTo(x, y - h * 0.9);
      g.lineTo(x + u * 0.9, y);
      g.lineTo(x, y + h * 0.9);
      g.lineTo(x - u * 0.9, y);
      g.fill();
    }
  }
}

/** Enroule le dessin autour d'un objet rond : chaque colonne de pixels descend selon sa distance au bord. */
function courber(source: HTMLCanvasElement, milieu: number, demiLargeur: number, fleche: number): HTMLCanvasElement {
  const { width: L, height: H } = source;
  const { canvas, g } = toile(L, H);
  for (let x = 0; x < L; x++) {
    const u = (x - milieu) / demiLargeur;
    if (Math.abs(u) < 1.1) g.drawImage(source, x, 0, 1, H, x, fleche * (0.5 - u * u), 1, H);
  }
  return canvas;
}

/** Impression : l'encre prend les plis et les ombres de la matière. */
function imprimer(source: HTMLCanvasElement, photo: HTMLImageElement): HTMLCanvasElement {
  const { width: L, height: H } = source;
  const matiere = toile(L, H);
  matiere.g.drawImage(photo, 0, 0, L, H);
  matiere.g.globalCompositeOperation = "destination-in";
  matiere.g.drawImage(source, 0, 0);
  const { canvas, g } = toile(L, H);
  g.drawImage(source, 0, 0);
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = 0.75;
  g.drawImage(matiere.canvas, 0, 0);
  return canvas;
}

// ---------------------------------------------------------------- Dessin complet

function composer({ objet: cle, face, rapport, nom, couleur }: Demande, creation: Creation, L: number, chargees: Images): HTMLCanvasElement {
  const objet = TOUS_OBJETS[cle];
  const { image: adresse } = vueDe(cle, face);
  const photo = chargees.get(adresse);
  if (!photo) throw new Error(`Image introuvable : ${adresse}`);
  const { canvas, g } = toile(L, hauteurPour(cle, L, face));
  const H = canvas.height;
  g.drawImage(photo, 0, 0, L, H);

  /** Couleur ou motif, fondu dans la photo et limité à la partie colorable de l'objet. */
  const teinter = (remplir: (g: CanvasRenderingContext2D) => void, fusion: GlobalCompositeOperation = "multiply", force = 1) => {
    const t = toile(L, H);
    t.g.save();
    if (objet.corps) {
      t.g.beginPath();
      objet.corps.forEach(([x, y]) => t.g.lineTo(x * L, y * H));
      t.g.closePath();
      t.g.clip();
    }
    remplir(t.g);
    // Découpe levée avant de rogner à la photo : sinon son bord laisse un filet de couleur hors de l'objet.
    t.g.restore();
    t.g.globalCompositeOperation = "destination-in";
    t.g.drawImage(photo, 0, 0, L, H);
    g.save();
    g.globalCompositeOperation = fusion;
    g.globalAlpha = force;
    g.drawImage(t.canvas, 0, 0);
    g.restore();
  };
  if (couleur && couleur.toLowerCase() !== "#ffffff" && !objet.fixe) {
    teinter((t) => {
      t.fillStyle = couleur;
      t.fillRect(0, 0, L, H);
    });
    const relief = reliefDe(couleur);
    if (relief) {
      const reflet = (t: CanvasRenderingContext2D) => {
        t.drawImage(photo, 0, 0, L, H);
        for (const [fusion, encre] of [["color-burn", relief.seuil], ["multiply", relief.teinte]] as const) {
          t.globalCompositeOperation = fusion;
          t.fillStyle = encre;
          t.fillRect(0, 0, L, H);
        }
      };
      teinter(reflet, "screen", relief.force);
    }
  }
  const { tressage } = creation;
  if (tressage && !objet.fixe) teinter((t) => tresser(t, L, H, tressage, Math.max(4, L * (objet.maille ?? 0.024))));

  const [zx, zy, zl, zh] = zoneUtile(cle, face, rapport);
  const zone = { x: zx * L, y: zy * H, l: zl * L, h: zh * H };
  const fil = Math.max(1.5, zone.l / (objet.fil ?? 120));
  const poser = (calques: readonly Calque[], brode: boolean) => {
    if (!calques.length) return;
    const t = toile(L, H);
    const marge = objet.net ? 0 : 0.03;
    t.g.beginPath();
    if (objet.rond) t.g.ellipse(zone.x + zone.l / 2, zone.y + zone.h / 2, zone.l / 2, zone.h / 2, 0, 0, 2 * Math.PI);
    else t.g.rect(zone.x - zone.l * marge, zone.y - zone.h * marge, zone.l * (1 + 2 * marge), zone.h * (1 + 2 * marge));
    t.g.clip();
    t.g.translate(zone.x, zone.y);
    for (const calque of calques) dessinerCalque(t.g, calque, zone.l, zone.h, nom, chargees);
    let dessin = brode ? broder(t.canvas, fil) : t.canvas;
    if (objet.courbe) dessin = courber(dessin, zone.x + zone.l / 2, zone.l / 2, objet.courbe * H);
    if (!brode && !objet.fixe) dessin = imprimer(dessin, photo);
    g.save();
    g.globalCompositeOperation = "source-atop";
    if (brode) {
      g.shadowColor = "rgba(0,0,0,.45)";
      g.shadowBlur = fil * 1.6;
      g.shadowOffsetX = fil * 0.5;
      g.shadowOffsetY = fil * 0.8;
    }
    g.drawImage(dessin, 0, 0);
    g.restore();
  };
  if (creation.broderie) {
    // Une photo ou un design tout fait ne se brode pas : il est imprimé sous le fil.
    poser(creation.calques.filter((c) => !seBrode(c)), false);
    poser(creation.calques.filter(seBrode), true);
  } else {
    poser(creation.calques, false);
  }
  return canvas;
}

const derniers = new WeakMap<HTMLCanvasElement, symbol>();

/**
 * Prépare images et polices, puis pose le dessin d'un seul coup : jusque-là, le canevas garde le précédent.
 * Renvoie `false` si une demande plus récente sur le même canevas l'a remplacé.
 */
async function poserSur(canvas: HTMLCanvasElement, creation: Creation, nom: Nom, autres: string[], composerImage: (chargees: Images) => HTMLCanvasElement, taille?: TailleUnivers) {
  const jeton = Symbol();
  derniers.set(canvas, jeton);
  const chargees = await preparer(creation, nom, autres, taille);
  if (derniers.get(canvas) !== jeton) return false;
  const dessin = composerImage(chargees);
  canvas.width = dessin.width;
  canvas.height = dessin.height;
  canvas.getContext("2d")?.drawImage(dessin, 0, 0);
  return true;
}

const resoudre = (creation: CleCreation | Creation): Creation => (typeof creation === "string" ? CREATIONS[creation] : creation);
const pixels = ({ largeur, densite = 1 }: Sortie) => Math.max(1, Math.round(largeur * densite));

/** Peint un objet avec sa création. Rejette si une image ou une police manque ; le canevas n'est alors pas touché. */
export function peindre(canvas: HTMLCanvasElement, demande: Demande, sortie: Sortie): Promise<boolean> {
  const creation = resoudre(demande.creation);
  return poserSur(canvas, creation, demande.nom, [vueDe(demande.objet, demande.face).image], (chargees) => composer(demande, creation, pixels(sortie), chargees));
}

/**
 * Peint une création seule, sans objet, au milieu d'un carré (gros plan de broderie, vignette). `rapport` : hauteur sur
 * largeur de la zone pour laquelle elle est pensée ; sans lui, elle remplit le carré.
 */
export function peindreSeule(canvas: HTMLCanvasElement, { creation: demandee, nom, rapport = 1 }: Pick<Demande, "creation" | "nom" | "rapport">, sortie: Sortie): Promise<boolean> {
  const creation = resoudre(demandee);
  return poserSur(canvas, creation, nom, [], (chargees) => {
    const c = pixels(sortie);
    const t = toile(c, c);
    const [L, H] = rapport > 1 ? [c / rapport, c] : [c, c * rapport];
    t.g.translate((c - L) / 2, (c - H) / 2);
    for (const calque of creation.calques) dessinerCalque(t.g, calque, L, H, nom, chargees);
    if (!creation.broderie) return t.canvas;
    const final = toile(c, c);
    final.g.shadowColor = "rgba(0,0,0,.4)";
    final.g.shadowBlur = c / 88;
    final.g.shadowOffsetY = c / 176;
    final.g.drawImage(broder(t.canvas, c / 105), 0, 0);
    return final.canvas;
  });
}

/**
 * Le dessin d'une face seul, à plat et sur fond transparent : le fichier que le vendeur imprime ou donne à broder.
 * Ni matière, ni fil, ni courbe : ce sont des effets de l'aperçu. `largeur` et `hauteur` en pixels. `rond` : coupé à la
 * même ellipse que l'aperçu, coins transparents (`Objet.rond`).
 */
export function peindreImpression(canvas: HTMLCanvasElement, creation: Creation, { largeur, hauteur, rond }: { largeur: number; hauteur: number; rond?: boolean }): Promise<boolean> {
  return poserSur(canvas, creation, undefined, [], (chargees) => {
    const t = toile(largeur, hauteur);
    if (rond) {
      const [a, b] = [t.canvas.width / 2, t.canvas.height / 2];
      t.g.ellipse(a, b, a, b, 0, 0, 2 * Math.PI);
      t.g.clip();
    }
    for (const calque of creation.calques) dessinerCalque(t.g, calque, t.canvas.width, t.canvas.height, undefined, chargees, "impression");
    return t.canvas;
  }, "impression");
}

/** Prépare les polices et photos d'une création, pour mesurer ses calques avec `boite` avant de la peindre. */
export const preparerCreation = (creation: Creation) => preparer(creation, undefined);
