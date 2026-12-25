import { SignJWT } from "jose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase } from "@/test/database";
import { authSecret } from "../auth-secret";
import { mettreALaCorbeille, sortirDeLaCorbeille } from "../corbeille";
import type { Db } from "../db";

/* Supprimer puis rétablir contre une vraie base (schéma temporaire) : la ligne revient identique, identifiant et dates compris. */
vi.stubEnv("AUTH_SECRET", "secret-de-test-de-plus-de-32-caracteres");

let database: ReturnType<typeof createTestDatabase>;
let db: Db;

beforeAll(() => {
  database = createTestDatabase("corbeille");
  db = database.db;
}, 60_000);
afterAll(() => database?.drop());
beforeEach(async () => {
  // Les refus écrivent leur cause au journal : attendu ici, donc muet.
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await db.review.deleteMany();
  await db.product.deleteMany();
  await db.user.deleteMany();
  await db.category.deleteMany();
  await db.promoCode.deleteMany();
  await db.shippingZone.deleteMany();
  await db.newsletterSubscriber.deleteMany();
  await db.newsletterIssue.deleteMany();
});

const HIER = new Date("2026-12-24T21:15:30.123Z");
const FIN = new Date("2026-12-31T20:59:59.000Z");

const creerCode = () => db.promoCode.create({ data: { code: "NOELY", type: "PERCENT", value: 10, minSubtotalCents: 5_000_000, maxUses: 100, usedCount: 34, expiresAt: FIN, active: false, createdAt: HIER } });

async function creerAvis() {
  const rayon = await db.category.create({ data: { name: "Maison", slug: "maison" } });
  const produit = await db.product.create({ data: { name: "Tasse Vato", slug: "tasse", description: "Une tasse.", priceCents: 1_200_000, sku: "TAS", categoryId: rayon.id } });
  const client = await db.user.create({ data: { name: "Miora", email: "miora@exemple.mg", passwordHash: "x" } });
  return db.review.create({ data: { productId: produit.id, userId: client.id, rating: 5, comment: "Offerte à mon père. « createdAt »", status: "HIDDEN", createdAt: HIER } });
}

describe("rétablir à l'identique", () => {
  it("un code promo, avec son compteur, son échéance et sa date de création", async () => {
    const code = await creerCode();
    const jeton = await mettreALaCorbeille("code", code);
    await db.promoCode.delete({ where: { id: code.id } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await db.promoCode.findMany()).toEqual([code]);
  });

  it("un code sans limite ni échéance", async () => {
    const code = await db.promoCode.create({ data: { code: "MISAOTRA", type: "FIXED", value: 500_000 } });
    const jeton = await mettreALaCorbeille("code", code);
    await db.promoCode.delete({ where: { id: code.id } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await db.promoCode.findMany()).toEqual([code]);
  });

  it("un avis masqué reste masqué", async () => {
    const avis = await creerAvis();
    const jeton = await mettreALaCorbeille("avis", avis);
    await db.review.delete({ where: { id: avis.id } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await db.review.findMany()).toEqual([avis]);
  });

  it("une zone de livraison", async () => {
    const zone = await db.shippingZone.create({ data: { name: "Nosy Be", nameEn: "Nosy Be", nameMg: "", priceCents: 2_500_000, minDays: 6, maxDays: 10, position: 4, active: false } });
    const jeton = await mettreALaCorbeille("zone", zone);
    await db.shippingZone.delete({ where: { id: zone.id } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await db.shippingZone.findMany()).toEqual([zone]);
  });

  it("un rayon et ses traductions", async () => {
    const avecTextes = { include: { translations: { orderBy: { locale: "asc" } } } } as const;
    const rayon = await db.category.create({
      data: { name: "Bébé", slug: "bebe", description: "Pour les tout petits", position: 3, translations: { create: [{ locale: "en", name: "Baby", description: "For the little ones" }, { locale: "mg", name: "Zazakely" }] } },
      ...avecTextes,
    });
    const jeton = await mettreALaCorbeille("rayon", rayon);
    await db.category.delete({ where: { id: rayon.id } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await db.category.findMany(avecTextes)).toEqual([rayon]);
  });

  it("un inscrit et les lettres déjà reçues", async () => {
    const lettre = await db.newsletterIssue.create({ data: { subject: "Mercredi", body: "Bonjour" } });
    const inscrit = await db.newsletterSubscriber.create({
      data: { email: "lala@exemple.mg", token: "abc", locale: "mg", createdAt: HIER, confirmedAt: FIN, confirmSentAt: HIER, deliveries: { create: { issueId: lettre.id, sentAt: FIN, ok: true } } },
      include: { deliveries: true },
    });
    const jeton = await mettreALaCorbeille("inscrit", inscrit);
    await db.newsletterSubscriber.delete({ where: { id: inscrit.id } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await db.newsletterSubscriber.findMany({ include: { deliveries: true } })).toEqual([inscrit]);
  });
});

describe("rétablissement refusé", () => {
  /** Jeton signé avec le vrai secret, dont on choisit l'audience et l'échéance. */
  const signer = (ligne: object, audience: string, echeance: string, secret = authSecret()) =>
    new SignJWT({ genre: "code", ligne: JSON.stringify(ligne) }).setProtectedHeader({ alg: "HS256" }).setAudience(audience).setIssuedAt().setExpirationTime(echeance).sign(secret);

  async function codeSupprime() {
    const code = await creerCode();
    await db.promoCode.delete({ where: { id: code.id } });
    return code;
  }

  it("le jeton témoin, signé à la main, est accepté", async () => {
    expect(await sortirDeLaCorbeille(db, await signer(await codeSupprime(), "corbeille", "1h"))).toBe(true);
  });

  it("un jeton dont la ligne a été modifiée", async () => {
    const [tete, corps, signature] = (await mettreALaCorbeille("code", await codeSupprime())).split(".");
    const faux = Buffer.from(Buffer.from(corps, "base64url").toString().replace("NOELY", "PIRAT")).toString("base64url");
    expect(faux).not.toBe(corps);
    expect(await sortirDeLaCorbeille(db, [tete, faux, signature].join("."))).toBe(false);
    expect(await db.promoCode.count()).toBe(0);
  });

  it("un jeton signé avec un autre secret, ou qui n'en est pas un", async () => {
    const autre = new TextEncoder().encode("un-autre-secret-de-plus-de-32-caracteres");
    expect(await sortirDeLaCorbeille(db, await signer(await codeSupprime(), "corbeille", "1h", autre))).toBe(false);
    expect(await sortirDeLaCorbeille(db, "n'importe quoi")).toBe(false);
    expect(await db.promoCode.count()).toBe(0);
  });

  it("un jeton périmé", async () => {
    expect(await sortirDeLaCorbeille(db, await signer(await codeSupprime(), "corbeille", "-1s"))).toBe(false);
    expect(await db.promoCode.count()).toBe(0);
  });

  it("un jeton d'une autre audience, comme celui d'une session", async () => {
    expect(await sortirDeLaCorbeille(db, await signer(await codeSupprime(), "session", "1h"))).toBe(false);
    expect(await db.promoCode.count()).toBe(0);
  });

  it("une ligne déjà rétablie n'est pas doublée", async () => {
    const jeton = await mettreALaCorbeille("code", await codeSupprime());
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(true);
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(false);
    expect(await db.promoCode.count()).toBe(1);
  });

  it("un code recréé entre-temps sous le même nom n'est pas écrasé", async () => {
    const jeton = await mettreALaCorbeille("code", await codeSupprime());
    await db.promoCode.create({ data: { code: "NOELY", type: "PERCENT", value: 50 } });
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(false);
    expect((await db.promoCode.findMany()).map((c) => c.value)).toEqual([50]);
  });

  it("un avis dont le produit a disparu", async () => {
    const avis = await creerAvis();
    const jeton = await mettreALaCorbeille("avis", avis);
    await db.product.deleteMany();
    expect(await sortirDeLaCorbeille(db, jeton)).toBe(false);
  });
});
