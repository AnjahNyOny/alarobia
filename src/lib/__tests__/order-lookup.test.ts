import { beforeEach, describe, expect, it, vi } from "vitest";
import { findOrder } from "@/actions/order-lookup";

/* Retrouver sa commande avec son numéro et son téléphone : ce que l'action répond, et ce qu'elle ne dit pas. */

type User = { id: string; role: string } | null;
const visiteur = vi.hoisted(() => ({ ip: "", user: null as User }));
const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": visiteur.ip }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns: string) => (key: string) => `${ns}.${key}` }));
vi.mock("@/lib/db", () => ({ db: { order: { findUnique } } }));
vi.mock("@/lib/auth", () => ({ getUser: async () => visiteur.user }));
vi.mock("@/i18n/server", () => ({
  redirectTo: async (href: string) => {
    throw new Error(`vers ${href}`);
  },
}));

const INVITE = { id: "cm1", number: "AL-482913", userId: null as string | null, gift: false, senderPhone: "", phone: "034 12 345 67" };
const commandes = new Map<string, typeof INVITE>();
let n = 0;

beforeEach(() => {
  // Une adresse neuve par test : les compteurs de l'action restent en mémoire.
  visiteur.ip = `203.0.113.${++n}`;
  visiteur.user = null;
  commandes.clear();
  commandes.set(INVITE.number, INVITE);
  findUnique.mockReset().mockImplementation(async ({ where }: { where: { number: string } }) => commandes.get(where.number) ?? null);
});

const chercher = (number: string, phone: string) => {
  const data = new FormData();
  data.set("number", number);
  data.set("phone", phone);
  return findOrder({}, data);
};
const INTROUVABLE = { error: "errors.orderNotFound" };

describe("findOrder", () => {
  it("ouvre la commande, quelle que soit la façon d'écrire le numéro et le téléphone", async () => {
    await expect(chercher("al 482 913", "+261 34 12 345 67")).rejects.toThrow("vers /order/cm1");
    await expect(chercher("482913", "0341234567")).rejects.toThrow("vers /order/cm1");
  });

  it("donne la même erreur que le numéro existe ou non", async () => {
    expect(await chercher("AL-482913", "034 99 999 99")).toEqual(INTROUVABLE);
    expect(await chercher("AL-000000", "034 12 345 67")).toEqual(INTROUVABLE);
  });

  it("cadeau : le téléphone de la personne qui offre, pas celui de la personne qui reçoit", async () => {
    commandes.set("AL-222222", { ...INVITE, id: "cm2", gift: true, senderPhone: "032 11 222 33" });
    expect(await chercher("AL-222222", "034 12 345 67")).toEqual(INTROUVABLE);
    await expect(chercher("AL-222222", "032 11 222 33")).rejects.toThrow("vers /order/cm2");
  });

  it("signale chaque champ mal rempli, sans chercher", async () => {
    expect(await chercher("?", "12")).toEqual({ error: "errors.formInvalid", fieldErrors: { number: "errors.orderNumberInvalid", phone: "errors.phoneInvalid" } });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("commande d'un compte : demande de se connecter, sauf si c'est déjà lui ou le vendeur", async () => {
    commandes.set("AL-333333", { ...INVITE, id: "cm3", userId: "u1" });
    await expect(chercher("AL-333333", INVITE.phone)).rejects.toThrow(`vers /login?next=${encodeURIComponent("/order/cm3")}`);
    visiteur.user = { id: "u1", role: "CUSTOMER" };
    await expect(chercher("AL-333333", INVITE.phone)).rejects.toThrow("vers /order/cm3");
    visiteur.user = { id: "admin", role: "ADMIN" };
    await expect(chercher("AL-333333", INVITE.phone)).rejects.toThrow("vers /order/cm3");
    // /login renverrait un visiteur connecté droit sur une page introuvable.
    visiteur.user = { id: "u2", role: "CUSTOMER" };
    expect(await chercher("AL-333333", INVITE.phone)).toEqual({ error: "errors.orderOtherAccount" });
  });

  it("limite les échecs d'une adresse, pas les recherches réussies", async () => {
    for (let i = 0; i < 25; i++) await expect(chercher("AL-482913", INVITE.phone)).rejects.toThrow("vers");
    for (let i = 0; i < 20; i++) expect(await chercher(`AL-5000${10 + i}`, INVITE.phone)).toEqual(INTROUVABLE);
    expect(await chercher("AL-482913", INVITE.phone)).toEqual({ error: "errors.rateLimited" });
  });

  it("limite les échecs sur un même numéro, d'où qu'ils viennent", async () => {
    for (let i = 0; i < 10; i++) {
      visiteur.ip = `198.51.100.${i}`;
      expect(await chercher("AL-777777", "034 00 000 00")).toEqual(INTROUVABLE);
    }
    visiteur.ip = "198.51.100.99";
    expect(await chercher("al 777777", "034 00 000 00")).toEqual({ error: "errors.rateLimited" });
  });
});
