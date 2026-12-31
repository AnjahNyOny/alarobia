// Tests navigateur en parties parallèles : une seule compilation, puis un serveur, une base et un port par partie.
//
//   node scripts/e2e-parties.mjs                 # 3 parties
//   node scripts/e2e-parties.mjs --parties=2     # machine chargée ou à court de mémoire
//
// Même suite que `npm run test:e2e`, seulement découpée par fichier. Bases alarobia_test, alarobia_test_2, alarobia_test_3
// (créées au besoin), ports 3100 et suivants. Journaux : test-results/partie-N.log. Code de sortie 1 au moindre échec.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, readdir } from "node:fs/promises";

const parties = Number(process.argv.find((a) => a.startsWith("--parties="))?.split("=")[1] ?? "3");

// L'adresse du site est figée à la compilation (port 3100) : ce qui la vérifie, ou suit un lien d'e-mail, va en partie 1.
const ADRESSE = /localhost:3100/;
const LIENS = ["mot-de-passe.spec.ts"];

const groupes = Array.from({ length: parties }, () => ({ fichiers: [], poids: 0 }));
const fichiers = [];
for (const nom of (await readdir("e2e")).filter((f) => f.endsWith(".spec.ts") && f !== "production.spec.ts")) {
  const source = await readFile(`e2e/${nom}`, "utf8");
  fichiers.push({ nom, poids: source.length, fixe: ADRESSE.test(source) || LIENS.includes(nom) });
}
// Les plus gros d'abord, chacun dans la partie la moins remplie.
fichiers.sort((a, b) => Number(b.fixe) - Number(a.fixe) || b.poids - a.poids);
for (const f of fichiers) {
  const g = f.fixe ? groupes[0] : groupes.reduce((a, b) => (b.poids < a.poids ? b : a));
  g.fichiers.push(f.nom);
  g.poids += f.poids;
}

const lancer = (commande, args, env, journal) =>
  new Promise((fini) => {
    const p = spawn(commande, args, { env: { ...process.env, ...env }, stdio: journal ? "pipe" : "inherit" });
    if (journal) {
      const flux = createWriteStream(journal);
      p.stdout.pipe(flux);
      p.stderr.pipe(flux);
    }
    p.on("close", (code) => fini(code ?? 1));
  });

// Mêmes variables que playwright.config.ts : l'adresse publique est écrite dans le code à la compilation.
const base = "postgresql://mac@localhost:5432/alarobia_test";
// La compilation lit la base (réglages de l'image de partage) : une colonne ajoutée au schéma doit déjà y être.
const schema = await lancer("npx", ["prisma", "db", "push", "--skip-generate"], { DATABASE_URL: base, DATABASE_URL_UNPOOLED: base });
if (schema !== 0) process.exit(schema);
const compile = await lancer("npx", ["next", "build"], {
  DATABASE_URL: base,
  DATABASE_URL_UNPOOLED: base,
  NEXT_DIST_DIR: ".next-e2e",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3100",
  TZ: "UTC",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
});
if (compile !== 0) process.exit(compile);

await mkdir("test-results", { recursive: true });
const codes = await Promise.all(
  groupes.map(async (g, i) => {
    const n = i + 1;
    // `--output` à part : Playwright vide son dossier de traces au démarrage.
    const args = ["playwright", "test", ...g.fichiers.map((f) => `e2e/${f}`), `--output=test-results/partie-${n}`];
    const code = await lancer("npx", args, { E2E_PARTIE: String(n) }, `test-results/partie-${n}.log`);
    const bilan = (await readFile(`test-results/partie-${n}.log`, "utf8")).split("\n").filter((l) => /^\s+\d+ (passed|failed|skipped|flaky|did not run)/.test(l));
    console.log(`partie ${n} (${g.fichiers.length} fichiers) : ${bilan.map((l) => l.trim()).join(", ") || "aucun résultat"}`);
    return code;
  }),
);
process.exit(codes.some((c) => c !== 0) ? 1 : 0);
