// Écriture en base du catalogue de `catalog.mjs` : zones de livraison, rayons et produits (traductions, photos,
// réglages de personnalisation). Partagée par `seed.mjs` (démonstration) et `init-production.mjs` (première mise
// en ligne), qui écrivent ainsi le même catalogue sans le recopier.
//
// Aucun tirage pseudo-aléatoire ici : la suite des tirages de `seed.mjs` (clients, avis, commandes) n'en dépend pas,
// et le jeu de démonstration reste identique d'un chargement à l'autre.
import { existsSync } from "node:fs";
import { categories, products, shippingZones } from "./catalog.mjs";

const img = (name) => `/products/${name}.jpg`;

// Même règle que `slugify` de src/lib/format.ts (demo-catalog.test.ts vérifie que les adresses sont uniques).
const slugify = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Une ligne de traduction par langue supplémentaire ; un champ absent reste vide et retombe sur le français.
const translations = (record, fields) => ({
  create: ["en", "mg"].map((locale) => ({ locale, ...Object.fromEntries(fields.map((f) => [f, record[locale]?.[f] ?? ""])) })),
});

/** Formes brodées dès le départ (confirmées par le propriétaire le 24/12/2026), au barème par défaut du schéma. Le T-shirt enfant l'était sous le gabarit `tshirt`. */
export const EMBROIDERED = ["tshirt", "kidstshirt", "babybody", "totebag", "cap", "cushion"];

// Surfaces imprimables d'exemple, en millimètres, par gabarit puis par taille ; « "" » vaut pour toutes les tailles.
const DEMO_AREAS = {
  tshirt: { S: [280, 383], M: [300, 410], L: [320, 437], XL: [340, 464] },
  mug: { "": [80, 80] },
  cushion: { "": [320, 282] },
  cap: { "": [110, 67] },
  totebag: { "": [280, 289] },
};

/**
 * Surfaces d'un produit de démonstration (`labels` : ses tailles, vide s'il n'en a pas). Seul `seed.mjs` les écrit : en
 * production, c'est au vendeur de mesurer ses objets.
 */
export function demoAreas(template, labels) {
  const sizes = DEMO_AREAS[template] ?? {};
  return (labels.length ? labels : [""]).flatMap((label) => {
    const area = sizes[label] ?? sizes[""];
    return area ? [{ label, widthMm: area[0], heightMm: area[1] }] : [];
  });
}

/** Zones de livraison, dans l'ordre de `catalog.mjs` (la première sert d'exemple sur l'accueil). */
export async function writeShippingZones(db) {
  await db.shippingZone.createMany({ data: shippingZones.map((z, position) => ({ ...z, position })) });
}

/**
 * Choix du statut des produits : en ligne (ACTIVE) pour le seul produit dont l'adresse est `slug`, brouillon (DRAFT)
 * pour tous les autres. Échoue si aucun produit du catalogue ne porte cette adresse : un nom changé dans catalog.mjs
 * mettrait sinon tout le catalogue en brouillon sans rien dire.
 */
export function onlyOnline(slug) {
  if (!products.some((p) => slugify(p.name) === slug))
    throw new Error(`aucun produit de prisma/catalog.mjs n'a l'adresse « ${slug} » : le produit à mettre en ligne est introuvable.`);
  return (productSlug) => (productSlug === slug ? "ACTIVE" : "DRAFT");
}

/** Champs d'un produit du catalogue, sans son statut, sa référence ni sa date. */
export function productData(p, categoryId) {
  return {
    name: p.name, tagline: p.tagline, description: p.description, details: p.details, stock: p.stock, featured: p.featured ?? false,
    slug: slugify(p.name),
    // Montants en unités mineures : 1 Ar = 100.
    priceCents: p.priceAr * 100,
    compareAtCents: p.compareAtAr ? p.compareAtAr * 100 : null,
    categoryId,
    ...(p.custom && {
      customTemplate: p.custom.template,
      customColors: p.custom.colors.join(","),
      customTextMax: p.custom.textMax,
      customImage: p.custom.image,
      customSurchargeCents: p.custom.surchargeAr * 100,
      customImageSurchargeCents: (p.custom.imageSurchargeAr ?? 0) * 100,
      customEmbroidery: EMBROIDERED.includes(p.custom.template),
      customWeaving: p.custom.weaving ?? false,
    }),
    images: { create: p.images.map((n, position) => ({ url: img(n), position })) },
    ...(p.variants?.length && { variants: { create: p.variants.map((v, position) => ({ label: v.label, stock: v.stock, position })) } }),
    translations: translations(p, ["name", "tagline", "description", "details"]),
  };
}

/**
 * Rayons puis produits. Renvoie les produits créés, avec leurs photos, dans l'ordre de `catalog.mjs`.
 * `status(slug)` choisit le statut de chaque produit ; sans lui, le statut par défaut du schéma (ACTIVE, en ligne).
 */
export async function writeCatalog(db, { status } = {}) {
  const cats = {};
  for (const [i, c] of categories.entries())
    cats[c.slug] = await db.category.create({
      data: { slug: c.slug, name: c.name, description: c.description, image: img(c.image), position: i, translations: translations(c, ["name", "description"]) },
    });

  const created = [];
  for (const [i, p] of products.entries()) {
    const slug = slugify(p.name);
    created.push(
      await db.product.create({
        data: {
          ...productData(p, cats[p.category].id),
          ...(status && { status: status(slug) }),
          sku: `AL-${p.category.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(3, "0")}`,
          // Dates de création étalées (deux jours d'écart) : l'ordre des nouveautés suit celui du catalogue.
          createdAt: new Date(Date.now() - (products.length - i) * 2 * 864e5),
        },
        include: { images: true, variants: { orderBy: { position: "asc" } } },
      })
    );
  }
  return created;
}

/**
 * Sépare les produits dont toutes les photos sont dans public/products/ de ceux qui attendent les leurs.
 * @template {{ images: string[] }} P
 * @param {P[]} liste
 */
export function trierParPhoto(liste) {
  const photo = (nom) => existsSync(new URL(`../public/products/${nom}.jpg`, import.meta.url));
  const prets = liste.filter((p) => p.images.every(photo));
  return { prets, attente: liste.filter((p) => !prets.includes(p)) };
}

/**
 * Ajoute à une base en service les produits de `liste` qu'elle n'a pas encore, comparés par adresse : toujours en
 * brouillon, sans toucher à ceux qui existent. Renvoie les adresses ajoutées et celles déjà présentes. `essai` : n'écrit rien.
 */
export async function addMissingProducts(db, liste, { essai = false } = {}) {
  const [rayons, presents] = await Promise.all([
    db.category.findMany({ select: { id: true, slug: true } }),
    db.product.findMany({ where: { slug: { in: liste.map((p) => slugify(p.name)) } }, select: { slug: true } }),
  ]);
  const ids = new Map(rayons.map((c) => [c.slug, c.id])), deja = presents.map((p) => p.slug);
  const absents = liste.filter((p) => !deja.includes(slugify(p.name)));
  const sansRayon = absents.filter((p) => !ids.has(p.category));
  if (sansRayon.length) throw new Error(`rayon introuvable dans la base : ${[...new Set(sansRayon.map((p) => p.category))].join(", ")}.`);
  // La référence reprend l'adresse : un numéro d'ordre pourrait être déjà pris par un produit du vendeur.
  if (!essai) for (const p of absents) await db.product.create({ data: { ...productData(p, ids.get(p.category)), status: "DRAFT", featured: false, sku: `AL-${slugify(p.name).toUpperCase()}` } });
  return { ajoutes: absents.map((p) => slugify(p.name)), deja };
}
