// Fabrique les visuels d'un post à partir de son fichier de description (docs/reseaux/posts/<id>.json) :
// carrousel 1080 × 1350 et vidéo verticale 1080 × 1920 avec voix off (Piper, français) et sous-titres.
//
//   node scripts/reseaux/fabriquer.mjs docs/reseaux/posts/presentation.json
//   BASE=http://localhost:3001 …        serveur à photographier pour les captures (par défaut localhost:3001)
//   --captures                           reprend les captures même si elles existent
//   --sans-video / --sans-carrousel      ne fabrique qu'une partie
//
// Sorties dans docs/reseaux/sorties/<id>/ (non suivi par git) : carrousel-N.png, video.mp4, planche.jpg
// (planche de contrôle à relire), captures/. Si l'appli Google Drive tourne, copie aussi les fichiers finaux
// dans « Alarobia – Réseaux sociaux/<id> ».
//
// Prérequis : ffmpeg (Homebrew), Piper (`uv tool install piper-tts`) et ses voix dans PIPER_VOIX
// (par défaut ~/.local/share/piper-voices) : voir docs/reseaux-sociaux.md, « Fabriquer un post ».
// Format du fichier de post : docs/reseaux/posts/LISEZMOI.md.

import { readFile, writeFile, mkdir, readdir, copyFile, access, rm } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = process.argv.slice(2);
const fichier = args.find((a) => !a.startsWith("--"));
if (!fichier) throw new Error("Donner le fichier du post : node scripts/reseaux/fabriquer.mjs docs/reseaux/posts/<id>.json");
const post = JSON.parse(await readFile(fichier, "utf8"));
const BASE = process.env.BASE ?? "http://localhost:3001";
const OUT = join(ROOT, "docs/reseaux/sorties", post.id);
const CAP = join(OUT, "captures");
const TMP = join(OUT, ".travail");
const FPS = 30;
const existe = (p) => access(p).then(() => true, () => false);
const ffmpeg = (a) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...a], { stdio: "inherit" });

await mkdir(CAP, { recursive: true });
await rm(TMP, { recursive: true, force: true });
await mkdir(TMP, { recursive: true });

// ---------- Prononciation : montants en toutes lettres, remplacements du post ----------
const UNITES = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf".split(" ");
const DIZAINES = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante", 8: "quatre-vingt" };
function moinsDeCent(n) {
  if (n < 20) return UNITES[n];
  const d = Math.floor(n / 10), u = n % 10;
  if (d === 7 || d === 9) return (d === 7 ? "soixante" : "quatre-vingt") + (u === 1 && d === 7 ? " et " : "-") + UNITES[10 + u];
  if (u === 0) return DIZAINES[d] + (d === 8 ? "s" : "");
  return DIZAINES[d] + (u === 1 && d !== 8 ? " et un" : "-" + UNITES[u]);
}
function moinsDeMille(n) {
  const c = Math.floor(n / 100), r = n % 100;
  const cent = c === 0 ? "" : c === 1 ? "cent" : UNITES[c] + " cent" + (r === 0 ? "s" : "");
  return [cent, r || !cent ? moinsDeCent(r) : ""].filter(Boolean).join(" ");
}
export function enLettres(n) {
  if (n === 0) return "zéro";
  const parts = [], m = Math.floor(n / 1e6), k = Math.floor((n % 1e6) / 1000), r = n % 1000;
  if (m) parts.push(moinsDeMille(m) + " million" + (m > 1 ? "s" : ""));
  if (k) parts.push(k === 1 ? "mille" : moinsDeMille(k).replace(/cents$/, "cent") + " mille");
  if (r) parts.push(moinsDeMille(r));
  return parts.join(" ");
}
const dire = (t) => {
  let s = t;
  for (const [a, b] of Object.entries(post.prononciation ?? {})) s = s.split(a).join(b);
  return s.replace(/(\d{1,3}(?:[ \u00a0\u202f]\d{3})*)\s?Ar\b/g, (_, n) => enLettres(Number(n.replace(/\D/g, ""))) + " ariary");
};

// ---------- Voix (Piper) ----------
const VOIX_DIR = process.env.PIPER_VOIX ?? join(homedir(), ".local/share/piper-voices");
const VOIX = { siwis: ["fr_FR-siwis-medium", 0], jessica: ["fr_FR-upmc-medium", 0], pierre: ["fr_FR-upmc-medium", 1] };
function lireWav(buf) {
  let o = 12, rate = 22050, data;
  while (o < buf.length) {
    const id = buf.toString("ascii", o, o + 4), len = buf.readUInt32LE(o + 4);
    if (id === "fmt ") rate = buf.readUInt32LE(o + 12);
    if (id === "data") data = buf.subarray(o + 8, o + 8 + len);
    o += 8 + len + (len % 2);
  }
  return { rate, pcm: new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)) };
}
let nVoix = 0;
function parler(texte, voix) {
  const [modele, locuteur] = VOIX[voix] ?? VOIX.siwis;
  const f = join(TMP, `voix-${nVoix++}.wav`);
  execFileSync("piper", ["-m", join(VOIX_DIR, modele + ".onnx"), "-s", String(locuteur), "--length-scale", String(post.video?.debit ?? 1), "-f", f], { input: dire(texte), stdio: ["pipe", "ignore", "ignore"] });
  return f;
}
function ecrireWav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length * 2, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length * 2, 40);
  return Buffer.concat([h, Buffer.from(pcm.buffer)]);
}

// ---------- Captures de la personnalisation ----------
const captures = { ...(post.captures ?? {}) };
// Une scène « frappe » demande une capture par lettre tapée.
for (const [i, sc] of (post.video?.scenes ?? []).entries()) {
  if (!sc.frappe) continue;
  const { texte, ...style } = sc.frappe;
  for (let n = 0; n <= texte.length; n++) captures[`frappe-${i}-${n}`] = { ...style, texte: texte.slice(0, n) };
}
const aPrendre = [];
for (const [k, c] of Object.entries(captures)) {
  const f = join(CAP, k + ".png"), meta = join(CAP, k + ".json"), sig = JSON.stringify({ produit: post.produit, ...c });
  if (args.includes("--captures") || !(await existe(f)) || (await readFile(meta, "utf8").catch(() => "")) !== sig) aPrendre.push([k, c, f, meta, sig]);
}
const browser = await chromium.launch();
if (aPrendre.length) {
  if (!post.produit) throw new Error("Le post a des captures mais pas de « produit » (slug de la fiche).");
  console.log(`${aPrendre.length} capture(s) sur ${BASE}/fr/products/${post.produit}`);
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto(`${BASE}/fr/products/${post.produit}`, { waitUntil: "networkidle" });
  await p.getByText("Personnaliser", { exact: true }).first().click();
  const champ = p.getByPlaceholder(/Un prénom/);
  for (const [, c, f, meta, sig] of aPrendre) {
    await p.locator(`input[name=face][value=${c.face ?? "front"}]`).check({ force: true });
    await champ.fill(c.texte ?? "");
    if (c.texte) {
      await p.locator(`input[name=police][value=${c.police ?? "enseigne"}]`).check({ force: true });
      await p.locator(`input[name=encre][value=${c.encre ?? "indigo"}]`).check({ force: true });
      const r = p.locator("input[type=range]");
      await r.nth(0).fill(String(c.taille ?? 85));
      await r.nth(1).fill(String(c.x ?? 50));
      await r.nth(2).fill(String(c.y ?? 50));
    }
    await p.waitForTimeout(700);
    await writeFile(f, await p.locator('canvas[aria-label^="Aperçu"]').screenshot());
    await writeFile(meta, sig);
  }
  await p.close();
}

// ---------- Images disponibles pour les modèles ----------
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const img = {};
for (const k of Object.keys(captures)) img[k] = "data:image/png;base64," + (await readFile(join(CAP, k + ".png"))).toString("base64");
for (const [k, chemin] of Object.entries(post.images ?? {})) img[k] = `data:${MIME[extname(chemin)]};base64,` + (await readFile(join(ROOT, chemin))).toString("base64");

// ---------- Rendu d'une image ----------
const [fontD, fontT, code] = await Promise.all([
  readFile(join(ROOT, "assets/fonts/Archivo-ExtraBold-Narrow.ttf")).then((b) => b.toString("base64")),
  readFile(join(ROOT, "assets/fonts/Archivo-Medium.ttf")).then((b) => b.toString("base64")),
  readFile(join(dirname(new URL(import.meta.url).pathname), "navigateur.js"), "utf8"),
]);
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
async function rendre(format, { modele, ...d }, sousTitre, fichierSortie) {
  const [W, H] = format === "video" ? [1080, 1920] : [1080, 1350];
  const utiles = Object.fromEntries(Object.entries(img).filter(([k]) => JSON.stringify(d).includes(`"${k}"`)));
  const spec = { format, W, H, modele, d, img: utiles, sousTitre };
  const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:D;src:url(data:font/ttf;base64,${fontD});font-weight:800}
@font-face{font-family:T;src:url(data:font/ttf;base64,${fontT});font-weight:500}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden}
body{position:relative;-webkit-font-smoothing:antialiased}
.d{font-family:D;font-weight:800;letter-spacing:-.01em;line-height:.92}
.t{font-family:T;font-weight:500;line-height:1.3;text-wrap:pretty}.abs{position:absolute}svg{display:block;overflow:visible}
</style></head><body><script>window.SPEC=${JSON.stringify(spec).replace(/</g, "\\u003c")}</script><script>${code}</script></body></html>`;
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("ERREUR", fichierSortie, e.message));
  await p.setViewportSize({ width: W, height: H });
  await p.setContent(page);
  await p.waitForFunction(() => window.__done === true, null, { timeout: 15000 });
  await writeFile(fichierSortie, await p.screenshot({ type: "png" }));
  await p.close();
}

const finaux = [];

// ---------- Carrousel ----------
if (post.carrousel && !args.includes("--sans-carrousel")) {
  for (const [i, slide] of post.carrousel.entries()) {
    const f = join(OUT, `carrousel-${i + 1}.png`);
    await rendre("carrousel", slide, null, f);
    finaux.push(f);
  }
  ffmpeg([...post.carrousel.flatMap((_, i) => ["-i", join(OUT, `carrousel-${i + 1}.png`)]), "-filter_complex", post.carrousel.length > 1 ? `${post.carrousel.map((_, i) => `[${i}]`).join("")}hstack=${post.carrousel.length},scale=-1:600` : "[0]scale=-1:600", join(OUT, "planche-carrousel.jpg")]);
  console.log(`carrousel : ${post.carrousel.length} images`);
}

// ---------- Vidéo ----------
if (post.video && !args.includes("--sans-video")) {
  const voix = post.video.voix ?? "siwis", PAUSE = 0.25, FIN = 0.45;
  const snap = (t) => Math.round(t * FPS) / FPS;
  let t0 = 0, rate = 22050;
  const pistes = [], morceaux = [];
  for (const [i, sc] of post.video.scenes.entries()) {
    // Phrases de la voix : une par sous-titre, chacune avec sa durée réelle.
    // Coupure après . ! ? … suivis d'une espace : une adresse comme alarobia-shop.netlify.app reste entière.
    const phrases = (sc.voix ?? "").split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean);
    let t = 0.2;
    const st = [];
    for (const ph of phrases) {
      const w = lireWav(await readFile(parler(ph, voix)));
      rate = w.rate;
      pistes.push({ debut: t0 + t, pcm: w.pcm });
      st.push({ debut: t, texte: ph });
      t += w.pcm.length / w.rate + PAUSE;
    }
    const duree = snap(Math.max(sc.duree ?? 1.6, phrases.length ? t - PAUSE + FIN : 0));
    // États visuels de la scène : frappe lettre par lettre, suite d'images, ou image fixe.
    const { frappe, suite } = sc, base = { ...sc };
    for (const k of ["voix", "duree", "frappe", "suite"]) delete base[k];
    let etats;
    if (frappe) {
      const n = frappe.texte.length, pas = 0.2, debut = Math.min(0.6, duree / 4);
      etats = Array.from({ length: n + 1 }, (_, k) => ({ debut: k === 0 ? 0 : debut + (k - 1) * pas, d: { ...base, image: `frappe-${i}-${k}`, champ: frappe.texte.slice(0, k) } }));
    } else if (suite) {
      etats = suite.map((im, k) => ({ debut: (k * duree) / suite.length, d: { ...base, image: im } }));
    } else etats = [{ debut: 0, d: base }];
    // Découpage en intervalles : un changement d'image ou de sous-titre ouvre un intervalle.
    const bornes = [...new Set([0, ...etats.map((e) => snap(e.debut)), ...st.map((s) => snap(s.debut)), duree])].filter((b) => b <= duree).sort((a, b) => a - b);
    for (let k = 0; k < bornes.length - 1; k++) {
      const a = bornes[k], etat = etats.filter((e) => snap(e.debut) <= a).at(-1), sous = st.filter((s) => snap(s.debut) <= a).at(-1);
      morceaux.push({ dur: snap(bornes[k + 1] - a), modele: etat.d.modele, d: etat.d, sousTitre: post.video.sousTitres === false ? null : sous?.texte ?? null });
    }
    t0 += duree;
  }
  // Images, réutilisées quand deux intervalles se ressemblent.
  const vues = new Map(), liste = [];
  for (const m of morceaux) {
    const cle = JSON.stringify([m.d, m.sousTitre]);
    if (!vues.has(cle)) {
      const f = join(TMP, `image-${vues.size}.png`);
      await rendre("video", m.d, m.sousTitre, f);
      vues.set(cle, f);
    }
    liste.push(`file '${vues.get(cle)}'\nduration ${m.dur.toFixed(4)}`);
  }
  liste.push(`file '${vues.get(JSON.stringify([morceaux.at(-1).d, morceaux.at(-1).sousTitre]))}'`);
  await writeFile(join(TMP, "liste.txt"), liste.join("\n") + "\n");
  // Piste de la voix : chaque phrase posée à son instant.
  const total = morceaux.reduce((s, m) => s + m.dur, 0), pcm = new Int16Array(Math.ceil(total * rate));
  for (const { debut, pcm: p } of pistes) pcm.set(p.subarray(0, Math.max(0, pcm.length - Math.round(debut * rate))), Math.round(debut * rate));
  await writeFile(join(TMP, "voix.wav"), ecrireWav(pcm, rate));
  const f = join(OUT, "video.mp4");
  ffmpeg(["-f", "concat", "-safe", "0", "-i", join(TMP, "liste.txt"), "-i", join(TMP, "voix.wav"), "-vf", `fps=${FPS},format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-c:a", "aac", "-b:a", "128k", "-af", "loudnorm=I=-16:TP=-1.5", "-shortest", "-movflags", "+faststart", f]);
  finaux.push(f);
  // Planche : une image par intervalle distinct, en réduction.
  const imgs = [...vues.values()];
  ffmpeg([...imgs.flatMap((x) => ["-i", x]), "-filter_complex", imgs.map((_, k) => `[${k}]scale=216:-1[v${k}]`).join(";") + ";" + imgs.map((_, k) => `[v${k}]`).join("") + `xstack=inputs=${imgs.length}:layout=${imgs.map((_, k) => `${(k % 10) * 216}_${Math.floor(k / 10) * 384}`).join("|")}:fill=white`, join(OUT, "planche-video.jpg")]);
  console.log(`vidéo : ${total.toFixed(1)} s, ${imgs.length} images distinctes, voix ${voix}`);
}
await browser.close();
await rm(TMP, { recursive: true, force: true });

// ---------- Copie dans le Drive (appli Google Drive pour ordinateur) ----------
const cloud = join(homedir(), "Library/CloudStorage");
const drives = (await readdir(cloud).catch(() => [])).filter((n) => n.startsWith("GoogleDrive-"));
let copie = false;
for (const dr of drives) for (const racine of ["Mon Drive", "My Drive"]) {
  const dossier = join(cloud, dr, racine, "Alarobia – Réseaux sociaux");
  if (!(await existe(dossier))) continue;
  const cible = join(dossier, post.id);
  await mkdir(cible, { recursive: true });
  for (const f of finaux) await copyFile(f, join(cible, f.split("/").at(-1)));
  console.log(`copié dans le Drive : ${cible}`);
  copie = true;
}
if (!copie) console.log("Drive : dossier introuvable (l'appli Google Drive tourne-t-elle ?). Fichiers dans " + OUT);
