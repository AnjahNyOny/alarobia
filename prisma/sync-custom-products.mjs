// Synchronise les produits personnalisables (`prisma/catalog-custom.mjs` + les 4 produits
// existants enrichis) vers la base locale ou la base de production Neon, sans toucher aux
// commandes, clients, réglages ni aux autres produits.
//
// Exemples :
//   node prisma/sync-custom-products.mjs --dry-run
//   node prisma/sync-custom-products.mjs --lot 1
//   node --env-file=.env.secrets.local prisma/sync-custom-products.mjs --dry-run
//   node --env-file=.env.secrets.local prisma/sync-custom-products.mjs
//
// Sécurité :
// - refuse de publier un produit dont la photo `public/products/<image>.jpg` ou le gabarit
//   `public/mockups/<template>-front.jpg` n'existe pas encore sur disque ;
// - idempotent : relancer le script met à jour les réglages/traductions/images sans créer de doublon.

import { existsSync } from "node:fs";
import path from "node:path";
import { baseProducts } from "./catalog.mjs";
import { newCustomProducts, upgradedCustomProducts } from "./catalog-custom.mjs";
import { EMBROIDERED } from "./write-catalog.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const usePreview = args.includes("--preview");
const lotIdx = args.indexOf("--lot");
const lotFilter = lotIdx !== -1 ? Number(args[lotIdx + 1]) : null;
const statusFlagIdx = args.indexOf("--status");
const targetStatus = statusFlagIdx !== -1 && args[statusFlagIdx + 1] === "DRAFT" ? "DRAFT" : "ACTIVE";

const slugify = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const img = (name) => `/products/${name}.jpg`;

function collectTargets() {
  const list = [];

  for (const [name, upgrade] of Object.entries(upgradedCustomProducts)) {
    if (lotFilter && upgrade.lot !== lotFilter) continue;
    const base = baseProducts.find((p) => p.name === name);
    if (!base) throw new Error(`Produit existant introuvable dans catalog.mjs : ${name}`);
    list.push({ ...base, ...upgrade, kind: "upgrade" });
  }

  for (const [idx, p] of newCustomProducts.entries()) {
    if (lotFilter && p.lot !== lotFilter) continue;
    list.push({ ...p, kind: "new", customIndex: idx + 1 });
  }

  return list;
}

function verifyAssets(targets) {
  const missing = [];
  for (const p of targets) {
    for (const image of p.images) {
      const full = path.join(process.cwd(), "public/products", `${image}.jpg`);
      if (!existsSync(full)) missing.push(`public/products/${image}.jpg (${p.name})`);
    }
    if (p.custom?.template) {
      for (const side of ["front", "back"]) {
        const full = path.join(process.cwd(), "public/mockups", `${p.custom.template}-${side}.jpg`);
        if (!existsSync(full)) missing.push(`public/mockups/${p.custom.template}-${side}.jpg (${p.name})`);
      }
    }
  }
  return missing;
}

async function main() {
  const variable = usePreview
    ? process.env.PREVIEW_DATABASE_URL_UNPOOLED
      ? "PREVIEW_DATABASE_URL_UNPOOLED"
      : "PREVIEW_DATABASE_URL"
    : process.env.DATABASE_URL_UNPOOLED
      ? "DATABASE_URL_UNPOOLED"
      : "DATABASE_URL";
  const databaseUrl = process.env[variable];
  if (!databaseUrl) {
    console.error(`sync-custom-products : ${variable} manquante.`);
    return 1;
  }

  const { host, pathname } = new URL(databaseUrl);
  console.log(`Base visée : ${host}${pathname} (${variable}) | statut cible : ${targetStatus}${dryRun ? " [DRY RUN]" : ""}`);

  const targets = collectTargets();
  const missing = verifyAssets(targets);
  if (missing.length > 0) {
    console.error("sync-custom-products : fichiers visuels manquants, opération annulée :");
    for (const m of missing) console.error(`  - ${m}`);
    return 1;
  }

  if (dryRun) {
    console.log(`${targets.length} produit(s) prêts à être synchronisés :`);
    for (const p of targets) {
      console.log(`  [Lot ${p.lot}] (${p.kind}) ${p.name} -> /products/${slugify(p.name)} (${p.priceAr} Ar, gabarit=${p.custom.template})`);
    }
    return 0;
  }

  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient({ datasourceUrl: databaseUrl });

  try {
    const categories = await db.category.findMany();
    const catBySlug = new Map(categories.map((c) => [c.slug, c]));

    let createdCount = 0;
    let updatedCount = 0;

    for (const p of targets) {
      const cat = catBySlug.get(p.category);
      if (!cat) throw new Error(`Rayon inexistant en base : ${p.category} (${p.name})`);
      const slug = slugify(p.name);
      const existing = await db.product.findUnique({ where: { slug }, include: { variants: true, images: true } });

      const customFields = {
        customTemplate: p.custom.template,
        customColors: p.custom.colors.join(","),
        customTextMax: p.custom.textMax,
        customImage: p.custom.image,
        customSurchargeCents: p.custom.surchargeAr * 100,
        customImageSurchargeCents: (p.custom.imageSurchargeAr ?? 0) * 100,
      };

      if (existing) {
        await db.$transaction(async (tx) => {
          await tx.product.update({
            where: { id: existing.id },
            data: {
              name: p.name,
              tagline: p.tagline,
              description: p.description,
              details: p.details,
              priceCents: p.priceAr * 100,
              featured: p.featured ?? false,
              status: targetStatus,
              categoryId: cat.id,
              ...customFields,
            },
          });

          // Met à jour les images si différentes
          const desiredUrls = p.images.map(img);
          const currentUrls = existing.images.sort((a, b) => a.position - b.position).map((i) => i.url);
          if (JSON.stringify(desiredUrls) !== JSON.stringify(currentUrls)) {
            await tx.productImage.deleteMany({ where: { productId: existing.id } });
            await tx.productImage.createMany({
              data: desiredUrls.map((url, position) => ({ productId: existing.id, url, position })),
            });
          }

          // Upsert des traductions EN et MG
          for (const locale of ["en", "mg"]) {
            const tr = p[locale] ?? {};
            await tx.productTranslation.upsert({
              where: { productId_locale: { productId: existing.id, locale } },
              update: {
                name: tr.name ?? "",
                tagline: tr.tagline ?? "",
                description: tr.description ?? "",
                details: tr.details ?? "",
              },
              create: {
                productId: existing.id,
                locale,
                name: tr.name ?? "",
                tagline: tr.tagline ?? "",
                description: tr.description ?? "",
                details: tr.details ?? "",
              },
            });
          }

          // Ajoute les variantes manquantes si le produit en déclare
          if (p.variants?.length) {
            const existingLabels = new Set(existing.variants.map((v) => v.label));
            for (const [position, v] of p.variants.entries()) {
              if (!existingLabels.has(v.label)) {
                await tx.productVariant.create({
                  data: { productId: existing.id, label: v.label, stock: v.stock, position },
                });
              }
            }
          }
        });
        updatedCount++;
        console.log(`  [MAJ] ${p.name} (${slug})`);
      } else {
        const sku = `AL-${p.category.slice(0, 3).toUpperCase()}-C${String(p.customIndex).padStart(2, "0")}`;
        await db.product.create({
          data: {
            name: p.name,
            slug,
            tagline: p.tagline,
            description: p.description,
            details: p.details,
            priceCents: p.priceAr * 100,
            sku,
            stock: p.stock,
            status: targetStatus,
            featured: p.featured ?? false,
            categoryId: cat.id,
            ...customFields,
            // Seulement à la création : ensuite, le vendeur règle la broderie sur la fiche.
            customEmbroidery: EMBROIDERED.includes(p.custom.template),
            images: { create: p.images.map((n, position) => ({ url: img(n), position })) },
            ...(p.variants?.length && {
              variants: { create: p.variants.map((v, position) => ({ label: v.label, stock: v.stock, position })) },
            }),
            translations: {
              create: ["en", "mg"].map((locale) => ({
                locale,
                name: p[locale]?.name ?? "",
                tagline: p[locale]?.tagline ?? "",
                description: p[locale]?.description ?? "",
                details: p[locale]?.details ?? "",
              })),
            },
          },
        });
        createdCount++;
        console.log(`  [CRÉÉ] ${p.name} (${slug}, ${sku})`);
      }
    }

    console.log(`Terminé : ${createdCount} créé(s), ${updatedCount} mis à jour (statut ${targetStatus}).`);
    return 0;
  } finally {
    await db.$disconnect();
  }
}

process.exitCode = await main();
