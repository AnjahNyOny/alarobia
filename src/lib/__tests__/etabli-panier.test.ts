import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { createTestDatabase } from "@/test/database";
import { ajouterCreation } from "@/actions/etabli";
import { placeOrder } from "@/actions/checkout";
import { creationDuPanier, getCart } from "../cart";
import { MAX_ORDER_CENTS } from "../constants";
import { lireCreationCommandee } from "../etabli/commande";
import { devis } from "../etabli/prix";
import { produitEtabli } from "../etabli/produit";
import { mesurerFil } from "../etabli/fil";
import { translateMail } from "../mail/translate";

/*
 * Une création de L'établi, de l'ajout au panier à la commande, contre une vraie base (schéma temporaire) : ce qui est
 * refusé, le prix recalculé, la ligne qui tombe quand le produit change, la copie figée. Et l'ancien format, toujours lu.
 */
const test = vi.hoisted(() => ({ db: null as Db | null, cookies: new Map<string, string>(), ip: 0, envoyes: new Set<string>() }));

vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T>(fn: T) => fn }));
vi.mock("../db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db")>()),
  get db() {
    return test.db;
  },
}));
vi.mock("../auth", () => ({ getUser: async () => null }));
vi.mock("../storage", () => ({ uploadExists: async (name: string) => test.envoyes.has(name) }));
vi.mock("../mail/notify", () => ({ notifyOrderPlaced: async () => {} }));
vi.mock("@/i18n/server", () => ({ redirectTo: async (path: string) => ({ message: path }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), after: () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": `203.0.113.${test.ip}` }),
  cookies: async () => ({
    get: (name: string) => (test.cookies.has(name) ? { value: test.cookies.get(name) } : undefined),
    set: (name: string, value: string) => void test.cookies.set(name, value),
    delete: (name: string) => void test.cookies.delete(name),
  }),
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "fr",
  getTranslations: async (ns: string) => (key: string, values?: Record<string, string>) => translateMail("fr")(`${ns}.${key}`, values),
}));

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let productId: string;
let tasseId: string;
let cell: (label: string, color: string) => string;
const file = (n: number) => `perso-00000000-0000-4000-8000-${String(n).padStart(12, "0")}.png`;
const erreur = (cle: string, valeurs?: Record<string, string>) => translateMail("fr")(`creation.erreurs.${cle}`, valeurs);

const REGLAGES = { priceCents: 100_000, customPrint: true, customEmbroidery: true, customWeaving: true, customEmbroideryCents: 500_000, customTemplate: "tshirt", customColors: "jaune,noir", customTextMax: 20 };
beforeAll(async () => {
  database = createTestDatabase("etabli");
  db = test.db = database.db;
  await db.storeSettings.create({ data: { id: 1 } });
  await db.shippingZone.create({ data: { id: "zone", name: "Tana", priceCents: 0, minDays: 1, maxDays: 2 } });
  const commun = { description: "", status: "ACTIVE", customImage: true, customSurchargeCents: 20_000, customImageSurchargeCents: 7_000 };
  const product = await db.product.create({
    data: {
      ...commun, ...REGLAGES, name: "T-shirt", slug: "t-shirt", sku: "TS", stock: 9,
      category: { create: { name: "Textile", slug: "textile" } },
      variants: { create: [{ label: "S", color: "jaune", stock: 9 }, { label: "M", color: "jaune", stock: 9 }, { label: "S", color: "noir", stock: 0 }] },
      printAreas: { create: [{ label: "S", widthMm: 280, heightMm: 383 }, { label: "M", widthMm: 300, heightMm: 410 }] },
    },
    include: { variants: true },
  });
  productId = product.id;
  cell = (label, color) => product.variants.find((v) => v.label === label && v.color === color)!.id;
  tasseId = (await db.product.create({ data: { ...commun, name: "Tasse", slug: "tasse", sku: "TA", stock: 5, priceCents: 50_000, customTemplate: "mug", customColors: "blanc", customTextMax: 20, categoryId: product.categoryId } })).id;
}, 60_000);
afterAll(() => database?.drop());
beforeEach(async () => {
  test.cookies.clear();
  test.ip += 1;
  test.envoyes = new Set([1, 2, 3, 4, 5].map(file));
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.customization.deleteMany();
  await db.product.update({ where: { id: productId }, data: REGLAGES });
  await db.productVariant.updateMany({ where: { productId, color: "jaune" }, data: { stock: 9 } });
});

const texte = { type: "texte", texte: "Anjah", police: "enseigne", couleur: "#111111", taille: 30, x: 50, y: 50 };
const carre = { type: "forme", forme: "carre", couleur: "#f0378f", taille: 80, x: 50, y: 50 };
const photo = (n: number) => ({ type: "photo", source: file(n), decoupe: "coeur", taille: 50, x: 50, y: 50 });
const creation = (plus = {}) => ({ couleur: "jaune", tressage: null, devant: { calques: [texte], broderie: false }, dos: { calques: [], broderie: false }, ...plus });
const DEVANT = { devant: { apercu: file(1), impression: file(2) } };
const DEUX = { ...DEVANT, dos: { apercu: file(3), impression: file(4) } };
type Envoi = Parameters<typeof ajouterCreation>[0];
const ajouter = (plus: Partial<Envoi> = {}) => ajouterCreation({ productId, variantId: cell("S", "jaune"), quantity: 1, creation: creation(), prixVu: 120_000, fichiers: DEVANT, ...plus });

describe("ajouterCreation", () => {
  it("met la création au panier, au prix du serveur", async () => {
    expect((await ajouter()).ok).toBe(true);
    expect((await getCart()).lines).toMatchObject([
      { unitCents: 120_000, quantity: 1, variantLabel: "S", variantColor: "jaune", image: `/uploads/${file(1)}`, custom: { format: 2, faces: { devant: "impression" }, textes: ["Anjah"] } },
    ]);
    expect(await db.customization.findFirst()).toMatchObject({ format: 2, side: "front", color: "jaune", preview: file(1), previewBack: null, print: file(2), printBack: null });
  });

  it("range l'impression et l'aperçu de la seconde face", async () => {
    const dos = { calques: [carre], broderie: false };
    expect((await ajouter({ creation: creation({ dos }), prixVu: 140_000, fichiers: DEUX })).ok).toBe(true);
    expect(await db.customization.findFirst()).toMatchObject({ preview: file(1), print: file(2), previewBack: file(3), printBack: file(4) });
    await db.customization.deleteMany();
    test.cookies.clear();
    expect((await ajouter({ creation: creation({ devant: { calques: [] }, dos }), fichiers: { dos: DEUX.dos } })).ok).toBe(true);
    expect(await db.customization.findFirst()).toMatchObject({ side: "back", preview: file(3), print: file(4), previewBack: null, printBack: null });
  });

  it("accepte un objet seulement tressé, avec son seul aperçu", async () => {
    const tresse = creation({ tressage: "rose", devant: { calques: [] } });
    expect((await ajouter({ creation: tresse, fichiers: { devant: { apercu: file(1), impression: "" } } })).ok).toBe(true);
    expect(await db.customization.findFirst()).toMatchObject({ preview: file(1), print: null });
    expect(await ajouter({ creation: tresse, variantId: cell("M", "jaune"), fichiers: {} })).toEqual({ error: erreur("fichiers") });
  });

  it("refuse un prix qui n'est plus le bon, et donne le nouveau", async () => {
    const refus = await ajouter({ prixVu: 119_900 });
    expect(refus.prixCents).toBe(120_000);
    expect(refus.error).toMatch(/1\s200\sAr/);
    expect((await ajouter({ prixVu: Number.NaN })).prixCents).toBe(120_000);
    expect(await db.customization.count()).toBe(0);
  });

  it("facture une broderie d'après le fil mesuré sur la taille choisie", async () => {
    const brodee = creation({ devant: { calques: [carre], broderie: true } });
    const produit = await db.product.findUniqueOrThrow({ where: { id: productId }, include: { variants: true, printAreas: true } });
    const attendu = devis(produitEtabli(produit)!, brodee as never, "M");
    expect(attendu.unitaireCents).toBeGreaterThan(600_000);
    const refus = await ajouter({ creation: brodee, variantId: cell("M", "jaune"), prixVu: 0 });
    expect(refus.prixCents).toBe(attendu.unitaireCents);
    expect((await ajouter({ creation: brodee, variantId: cell("M", "jaune"), prixVu: attendu.unitaireCents })).ok).toBe(true);
    expect((await getCart()).lines[0].unitCents).toBe(attendu.unitaireCents);
  });

  it("refuse un prix au-delà du plafond d'une commande", async () => {
    await db.product.update({ where: { id: productId }, data: { customEmbroideryCents: MAX_ORDER_CENTS } });
    const refus = await ajouter({ creation: creation({ devant: { calques: [carre], broderie: true } }), prixVu: 0 });
    expect(refus.error).toMatch(/20\s000\s000/);
    expect(await db.customization.count()).toBe(0);
  });

  it("refuse ce que le produit ne permet pas", async () => {
    expect(await ajouter({ creation: creation({ couleur: "noir" }) })).toEqual({ error: erreur("couleurCase") });
    expect(await ajouter({ creation: creation({ couleur: "bleu" }) })).toEqual({ error: erreur("couleur") });
    expect(await ajouter({ creation: creation({ devant: { calques: [] } }) })).toEqual({ error: erreur("vide") });
    expect(await ajouter({ creation: { n: 1 } })).toEqual({ error: erreur("illisible") });
    expect(await ajouter({ productId: tasseId, variantId: undefined, creation: creation({ couleur: "blanc", dos: { calques: [carre] } }) })).toEqual({ error: erreur("dos") });
    await db.product.update({ where: { id: productId }, data: { customPrint: false } });
    expect(await ajouter()).toEqual({ error: erreur("technique") });
    expect(await db.customization.count()).toBe(0);
  });

  it("refuse une case absente, étrangère ou épuisée", async () => {
    const t = translateMail("fr");
    expect(await ajouter({ variantId: undefined })).toEqual({ error: t("errors.colorSizeRequired") });
    expect(await ajouter({ variantId: "inconnue" })).toEqual({ error: t("errors.productUnavailable") });
    expect(await ajouter({ variantId: cell("S", "noir"), creation: creation({ couleur: "noir" }) })).toEqual({ error: t("errors.outOfStock") });
  });

  it("refuse une photo ou un fichier que le serveur n'a pas reçus", async () => {
    expect(await ajouter({ creation: creation({ devant: { calques: [photo(9)] } }) })).toEqual({ error: erreur("photoPerdue") });
    expect(await ajouter({ fichiers: { devant: { apercu: file(1), impression: file(9) } } })).toEqual({ error: erreur("fichiers") });
    expect(await ajouter({ fichiers: { devant: { apercu: "../.env", impression: file(2) } } })).toEqual({ error: erreur("fichiers") });
    expect(await ajouter({ creation: creation({ dos: { calques: [carre] } }), prixVu: 140_000 })).toEqual({ error: erreur("fichiers") });
    expect(await ajouter({ fichiers: null as never })).toEqual({ error: erreur("fichiers") });
  });

  it("augmente la ligne de la même création, mais en fait une autre pour une autre taille", async () => {
    await ajouter();
    await ajouter({ quantity: 2, fichiers: {} });
    expect((await getCart()).lines.map((l) => l.quantity)).toEqual([3]);
    // Les fichiers suivent la surface de la taille : ceux du S ne servent pas au M.
    await ajouter({ variantId: cell("M", "jaune"), fichiers: DEUX });
    expect((await getCart()).lines).toHaveLength(2);
    expect(await db.customization.count()).toBe(2);
  });

  it("rouvre une création du panier, puis remplace sa ligne", async () => {
    await ajouter({ quantity: 2 });
    const [avant] = (await getCart()).lines;
    const id = avant.customization!.id;
    expect(await creationDuPanier(id, productId)).toMatchObject({ taille: "S", quantite: 2, creation: { couleur: "jaune", devant: { calques: [{ texte: "Anjah" }] } } });
    // Rien à changer : la ligne prend la quantité demandée, elle ne s'additionne pas.
    await ajouter({ remplace: id });
    expect((await getCart()).lines.map((l) => l.quantity)).toEqual([1]);
    const autre = creation({ devant: { calques: [{ ...texte, texte: "Miora" }], broderie: false } });
    expect((await ajouter({ creation: autre, remplace: id, fichiers: DEUX })).ok).toBe(true);
    const { lines } = await getCart();
    expect(lines).toHaveLength(1);
    expect(lines[0].etabli?.creation.devant.calques[0]).toMatchObject({ texte: "Miora" });
  });

  it("ne rouvre pas la création d'un autre panier", async () => {
    await ajouter();
    const id = (await getCart()).lines[0].customization!.id;
    expect(await creationDuPanier(id, tasseId)).toBeNull();
    test.cookies.clear();
    expect(await creationDuPanier(id, productId)).toBeNull();
  });

  it("limite le débit par adresse", async () => {
    for (let i = 0; i < 30; i++) await ajouter({ creation: null });
    expect(await ajouter()).toEqual({ error: erreur("debit") });
  });
});

describe("panier", () => {
  it.each([
    ["la technique n'est plus proposée", { customPrint: false }],
    ["l'objet n'est plus personnalisable", { customTemplate: "" }],
  ])("la ligne tombe si %s", async (_, data) => {
    await ajouter();
    expect((await getCart()).lines).toHaveLength(1);
    await db.product.update({ where: { id: productId }, data });
    expect((await getCart()).lines).toHaveLength(0);
  });

  it("la ligne tombe si sa case a changé de couleur, et si la couleur n'est plus proposée", async () => {
    await ajouter();
    await db.productVariant.update({ where: { id: cell("S", "jaune") }, data: { color: "bleu" } });
    expect((await getCart()).lines).toHaveLength(0);
    await db.productVariant.update({ where: { id: cell("S", "jaune") }, data: { color: "jaune" } });
    test.cookies.clear();
    await ajouter({ productId: tasseId, variantId: undefined, creation: creation({ couleur: "blanc" }), prixVu: 70_000 });
    expect((await getCart()).lines).toHaveLength(1);
    await db.product.update({ where: { id: tasseId }, data: { customColors: "noir" } });
    expect((await getCart()).lines).toHaveLength(0);
    await db.product.update({ where: { id: tasseId }, data: { customColors: "blanc" } });
  });

  it("suit le prix du produit, même après un premier calcul", async () => {
    await ajouter();
    expect((await getCart()).lines[0].unitCents).toBe(120_000);
    await db.product.update({ where: { id: productId }, data: { priceCents: 200_000 } });
    expect((await getCart()).lines[0].unitCents).toBe(220_000);
  });

  it("lit toujours l'ancien format, au même prix", async () => {
    const design = { side: "front", color: "jaune", front: { texts: [{ id: "t", text: "Soa" }], images: [] }, back: { texts: [{ id: "u", text: "Hery" }], images: [] } };
    const c = await db.customization.create({ data: { productId, color: "jaune", data: JSON.stringify(design), preview: file(1), print: file(2), printBack: file(4) } });
    test.cookies.set("cart", JSON.stringify([{ id: productId, v: cell("S", "jaune"), c: c.id, q: 1 }]));
    expect((await getCart()).lines).toMatchObject([{ unitCents: 140_000, custom: { sides: ["front", "back"], texts: ["Soa", "Hery"] } }]);
    expect((await placeOrder({}, formulaire())).message).toMatch(/^\/order\//);
    const item = await db.orderItem.findFirstOrThrow();
    expect(JSON.parse(item.customization!)).toMatchObject({ template: "tshirt", front: { texts: [{ text: "Soa" }] }, printFront: file(2), printBack: file(4) });
    expect(JSON.parse(item.customization!)).not.toHaveProperty("format");
  });
});

function formulaire() {
  const form = new FormData();
  for (const [k, value] of Object.entries({ email: "hery@example.mg", fullName: "Hery Rasoa", phone: "034 55 666 77", line1: "Lot 14", district: "Mahamasina", city: "Antananarivo", province: "Antananarivo", postalCode: "", line2: "", shippingZoneId: "zone", paymentMethod: "COD" })) form.set(k, value);
  return form;
}

describe("commande", () => {
  it("fige la création, sa surface, son fil et ses fichiers", async () => {
    const brodee = creation({ devant: { calques: [carre, photo(5)], broderie: true }, dos: { calques: [texte], broderie: false } });
    const { prixCents } = await ajouter({ creation: brodee, prixVu: 0 });
    expect((await ajouter({ creation: brodee, prixVu: prixCents!, fichiers: DEUX })).ok).toBe(true);
    expect((await placeOrder({}, formulaire())).message).toMatch(/^\/order\//);

    const item = await db.orderItem.findFirstOrThrow();
    expect(item).toMatchObject({ priceCents: prixCents, printUrl: `/uploads/${file(2)}`, imageUrl: `/uploads/${file(1)}` });
    expect(lireCreationCommandee(item.customization)).toEqual({
      template: "tshirt",
      creation: brodee,
      surface: { widthMm: 280, heightMm: 383 },
      fil: { devant: mesurerFil([carre as never], 280, 383) },
      printFront: file(2),
      printBack: file(4),
      previewBack: file(3),
    });
    expect((await db.customization.findFirstOrThrow()).orderedAt).not.toBeNull();
  });
});
