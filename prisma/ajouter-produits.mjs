// Ajoute à une base déjà en service les produits de la collection « univers » qu'elle n'a pas (catalog-univers.mjs),
// toujours en brouillon. Ne modifie ni ne supprime aucun produit existant ; peut être relancé.
//
//   node --env-file=.env.secrets.local prisma/ajouter-produits.mjs             montre ce qui serait ajouté
//   node --env-file=.env.secrets.local prisma/ajouter-produits.mjs --ecrire    l'ajoute
//
// Un produit dont la photo manque dans public/products/ est laissé de côté : sa fiche serait vide.
import { existsSync } from "node:fs";
import { universProducts } from "./catalog-univers.mjs";
import { addMissingProducts } from "./write-catalog.mjs";

const photo = (nom) => existsSync(new URL(`../public/products/${nom}.jpg`, import.meta.url));

async function main() {
  // Adresse lue et passée explicitement : sans elle, Prisma prendrait celle de .env, la base de développement.
  const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ajouter-produits : DATABASE_URL_UNPOOLED et DATABASE_URL manquantes.");
    return 1;
  }
  const { host, pathname } = new URL(databaseUrl);
  console.log(`Base visée : ${host}${pathname}.`);
  const prets = universProducts.filter((p) => p.images.every(photo));
  const attente = universProducts.filter((p) => !prets.includes(p));
  if (attente.length) console.log(`Sans photo, laissés de côté : ${attente.map((p) => p.name).join(", ")}.`);

  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  const ecrire = process.argv.includes("--ecrire");
  try {
    const { ajoutes, deja } = ecrire
      ? await db.$transaction((tx) => addMissingProducts(tx, prets), { maxWait: 30_000, timeout: 300_000 })
      : await addMissingProducts(db, prets, { essai: true });
    console.log(`Déjà dans la base : ${deja.length}. ${ecrire ? "Ajoutés en brouillon" : "Seraient ajoutés en brouillon"} : ${ajoutes.join(", ") || "aucun"}.`);
    if (!ecrire && ajoutes.length) console.log("Rien n'a été écrit. Relancer avec --ecrire pour les ajouter.");
    return 0;
  } catch (error) {
    console.error("ajouter-produits : échec, rien n'a été écrit.");
    console.error(error);
    return 1;
  } finally {
    await db.$disconnect();
  }
}

process.exitCode = await main();
