// Photos d'objets vierges, faites par Gemini Neon (`agy`, connecté au compte du propriétaire).
//   node scripts/univers/vierges.mjs [filtre…]     ne refait que ce qui manque dans docs/redesign/univers/vierges
//   AGY=/chemin/agy node …                         autre emplacement de agy
// Chaque objet est photographié en blanc sur fond vert, qui ne se confond avec aucune ombre (`detourer.mjs`) ; le
// moteur le teinte dans toutes les couleurs. Le dos part de la photo du devant (`de`), pour garder la même silhouette.
// Le noir d'un tissu se teinte aussi bien (essayé le 26/12/2026) ; seule la tasse noire a sa photo.
// Regarder chaque image avant de l'employer.
import { spawn } from "node:child_process";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const SORTIE = fileURLToPath(new URL("../../docs/redesign/univers/vierges/", import.meta.url));
const AGY = process.env.AGY ?? join(homedir(), ".gemini/bin/agy");
const A_LA_FOIS = 3, ESSAIS = 2;
// Le compte n'a droit qu'à une dizaine d'images, puis attend de 5 à 12 heures (mesuré le 26/12/2026) : au premier refus, on
// s'arrête et on relance plus tard. Les objets sont rangés par ordre d'utilité.
let quota = "";

const vetement = (quoi) => `a blank pure white ${quoi}, front view, ghost mannequin laid perfectly flat and symmetrical, whole garment visible with margin, clearly visible soft grey folds and seams`;
const DOS = "show the back of exactly the same garment: same outline, same size, same position, same light, same flat background; only the neckline or hood, the closures and the folds change to those of the back";
const NOIR = "the same object in black, folds and volume still visible: exactly the same outline, size, position, relief and light, same flat background";

export const VIERGES = {
  // Objets des 22 designs
  "tshirt": { photo: vetement("oversized heavyweight cotton t-shirt with a ribbed crew neck, sleeves spread") },
  "tshirt-dos": { de: "tshirt", retouche: DOS },
  "tote": { photo: "a blank white cotton canvas tote bag with two long handles standing straight up, perfectly flat and symmetrical, front view, visible canvas weave" },
  "polo": { photo: vetement("piqué cotton polo shirt with a ribbed collar and a two-button placket, short sleeves spread") },
  "sweat": { photo: vetement("heavyweight fleece pullover hoodie, kangaroo pocket, drawstrings, hood laid flat above the shoulders, sleeves slightly spread") },
  "tasse": { photo: "a blank white glossy ceramic mug, straight cylinder, handle on the right, seen exactly from the front with the camera slightly above the rim, soft shading showing the curve" },
  "sweat-dos": { de: "sweat", retouche: DOS },
  "tasse-noir": { de: "tasse", retouche: `${NOIR}; the ceramic is matt black inside and outside` },
  "casquette": { photo: "a blank white cotton baseball cap, seen exactly from the front, symmetrical, curved visor toward the camera, six panels, visible stitching, no patch" },
  "coque": { photo: "a blank white matt smartphone case, back side facing the camera straight on, standing upright, square camera cut-out at the top left, rounded corners, no phone inside, no brand" },
  "tablier": { photo: "a blank white cotton cook's bib apron with a neck strap, one wide front pocket and side ties hanging down, laid perfectly flat and symmetrical, front view, soft folds" },
  "affiche": { photo: "a poster frame in portrait format with a thin light oak wood border, containing a completely blank white sheet of paper, no mat, no glass reflection, seen exactly from the front" },
  "carnet": { photo: "a blank white hardcover notebook in portrait format, closed, front cover facing the camera straight on, rounded corners, white vertical elastic band near the right edge" },
  "gourde": { photo: "a blank white powder-coated insulated steel water bottle with a brushed steel screw cap, standing upright, seen exactly from the front, soft vertical highlights showing the cylinder" },
  "coussin": { photo: "a blank white square cotton cushion, plump, seen exactly from the front, symmetrical, soft folds at the four corners" },
  "tapis": { photo: "a blank white rectangular mouse pad with rounded corners, landscape, seen exactly from above, thin black rubber edge, fine fabric texture" },
  "polo-dos": { de: "polo", retouche: DOS },
  // Objets en plus, pour remplir le catalogue
  "col-rond": { photo: vetement("heavyweight fleece crewneck sweatshirt with ribbed collar, cuffs and hem, long sleeves slightly spread") },
  "col-rond-dos": { de: "col-rond", retouche: DOS },
  "enfant": { photo: vetement("children's cotton t-shirt, small child proportions, ribbed crew neck, short sleeves spread") },
  "enfant-dos": { de: "enfant", retouche: DOS },
  "bob": { photo: "a blank white cotton bucket hat, seen exactly from the front at eye level, symmetrical, visible stitching on the brim" },
  "bonnet": { photo: "a blank white ribbed knit beanie with a folded cuff, laid flat, seen exactly from the front, symmetrical, no patch" },
  "gobelet": { photo: "a blank white powder-coated insulated steel tumbler, slightly tapered, clear plastic lid, no straw, standing upright, seen exactly from the front" },
  "trousse": { photo: "a blank white cotton canvas zip pouch, landscape rectangle, white zip along the top edge, laid flat, seen exactly from above, soft folds" },
  "plaid": { photo: "a blank white soft fleece blanket spread open flat, portrait rectangle, seen exactly from above, soft folds, hemmed edges" },
  "sous-verre": { photo: "a single blank white round ceramic coaster, seen exactly from above, thin visible edge" },
  "badge": { photo: "a single blank white round metal pin button badge, glossy, slightly domed, seen exactly from the front, soft highlight on the rim" },
  "tapis-bureau": { photo: "a blank white extra-wide gaming desk mat, very wide landscape rectangle about 2.2 times wider than high, rounded corners, stitched edge, seen exactly from above" },
};

const FIN = "No logo, no text, no label, no person, no hand, no hanger, no other object.";
const consigne = (cle, { photo, retouche }) => photo
  ? `Generate exactly one image with your image generation tool and save it in the current directory as ${cle}.png. Do not write code, do not draw it with a script. Image: e-commerce product photo of ${photo}. Camera straight on, soft even studio light, plain perfectly flat pure chroma-key green background (#00b140) edge to edge, no shadow and no gradient on the background, no green reflection on the object. ${FIN} The object fills about 85% of the square image. Square, highest resolution available. When done, reply only with the file path and its pixel size.`
  : `Use your image generation tool with the image file ref.png of the current directory as the reference image to edit. Save the result in the current directory as ${cle}.png. Do not write code. Edit: ${retouche}. ${FIN} When done, reply only with the file path and its pixel size.`;

const existe = (f) => access(f).then(() => true, () => false);
const fichier = (cle) => join(SORTIE, `${cle}.webp`);

async function photographier(cle) {
  const dossier = await mkdtemp(join(tmpdir(), "vierge-"));
  try {
    const { de } = VIERGES[cle];
    if (de) await sharp(fichier(de)).png().toFile(join(dossier, "ref.png"));
    let dit = "";
    const code = await new Promise((ok, non) => {
      const p = spawn(AGY, ["--model", "gemini-4-neon-medium", "--mode", "accept-edits", "--print-timeout", "170s", "-p", consigne(cle, VIERGES[cle])], { cwd: dossier, stdio: ["ignore", "pipe", "pipe"], timeout: 200_000 });
      p.stdout.on("data", (d) => (dit += d)); p.stderr.on("data", (d) => (dit += d)); p.on("error", non); p.on("close", ok);
    });
    const png = join(dossier, `${cle}.png`);
    if (/RESOURCE_?EXHAUSTED|quota/i.test(dit) && !(await existe(png))) quota ||= dit.match(/reset\w* (?:after|in) (\w+)/i)?.[1] ?? "plus tard";
    if (!(await existe(png))) throw new Error(`pas d'image (code ${code}) : ${dit.trim().slice(-300)}`);
    await sharp(png).webp({ quality: 95 }).toFile(fichier(cle));
  } finally { await rm(dossier, { recursive: true, force: true }); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(SORTIE, { recursive: true });
  const filtres = process.argv.slice(2), attente = [];
  for (const cle of Object.keys(VIERGES)) if ((!filtres.length || filtres.some((f) => cle.includes(f))) && !(await existe(fichier(cle)))) attente.push(cle);
  console.log(`${attente.length} à faire`);
  // Une retouche attend sa photo de référence ; si celle-ci échoue, la retouche échoue avec elle.
  const faites = new Map(), libre = Array.from({ length: A_LA_FOIS }, (_, i) => i), files = [];
  const prendre = () => (libre.length ? Promise.resolve(libre.pop()) : new Promise((ok) => files.push(ok)));
  const rendre = (n) => { const suivant = files.shift(); if (suivant) suivant(n); else libre.push(n); };
  const faire = async (cle) => {
    const { de } = VIERGES[cle];
    if (de && faites.has(de)) await faites.get(de);
    if (de && quota) return;
    if (de && !(await existe(fichier(de)))) throw new Error(`référence absente : ${de}`);
    const n = await prendre();
    if (quota) { rendre(n); return; }
    try { for (let e = 1; ; e++) try { await photographier(cle); console.log(cle); return; } catch (x) { if (quota) return; if (e === ESSAIS) throw x; console.error(`${cle} : ${x.message} ; nouvel essai`); } } finally { rendre(n); }
  };
  for (const cle of attente) faites.set(cle, faire(cle).catch((x) => { console.error(`ÉCHEC ${cle} : ${x.message}`); process.exitCode = 1; }));
  await Promise.all(faites.values());
  if (quota) { console.error(`Quota d'images épuisé, à relancer dans ${quota}.`); process.exitCode = 1; }
}
