import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GiftsPage from "@/app/[locale]/(store)/gifts/page";
import HelpPage from "@/app/[locale]/(store)/help/page";
import LegalPage from "@/app/[locale]/(store)/legal/page";
import ThanksPage from "@/app/[locale]/(store)/order/[id]/thanks/page";
import OrderPage from "@/app/[locale]/(store)/order/[id]/page";
import { Footer } from "@/components/store/footer";
import type { Locale } from "@/i18n/routing";
import { translateMail } from "../mail/translate";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import mg from "../../../messages/mg.json";

/* Ce que la boutique dit d'elle-même : comment la joindre, qui l'édite, et le paiement qu'elle promet. Pages rendues avec les vrais textes. */

const MESSAGES = { fr, en, mg };
const FERME = { mvolaNumber: "", orangeMoneyNumber: "", airtelMoneyNumber: "", mvolaOpen: true, orangeMoneyOpen: true, airtelMoneyOpen: true, codOpen: true };
const REGLAGES = { storeName: "Alarobia", contactEmail: "boutique@exemple.mg", currency: "MGA", freeShippingThresholdCents: 0, mobileMoneyName: "", whatsappNumber: "", ...FERME };
const COMMANDE = {
  id: "c1", number: "AL-1234", status: "PENDING", paymentMethod: "COD", paymentReference: null, paymentDeclaredAt: null, paidAt: null, readyAt: null, shippedAt: null, deliveredAt: null,
  createdAt: new Date("2026-12-01T08:00:00Z"), updatedAt: new Date("2026-12-01T08:00:00Z"), promisedFrom: null, promisedTo: null, deliveryFrom: null, deliveryTo: null,
  totalCents: 2_000_000, subtotalCents: 2_000_000, shippingCents: 0, discountCents: 0, promoCode: null, trackingNumber: null, userId: null, email: "", locale: "fr",
  gift: false, giftAnonymous: false, giftNoPrices: false, giftMessage: "", senderName: "", senderPhone: "",
  fullName: "Soa Rakoto", line1: "Lot 1", line2: null, district: "Isoraka", postalCode: "101", city: "Antananarivo", province: "Antananarivo", phone: "034 12 345 67", items: [],
};

const test = vi.hoisted(() => ({ locale: "fr" as "fr" | "en" | "mg", reglages: {} as Record<string, unknown> }));
vi.mock("../settings", () => ({ getSettings: async () => test.reglages }));
vi.mock("../auth", () => ({ getUser: async () => null }));
vi.mock("../db", () => ({ db: { product: { findMany: async () => [] }, shippingZone: { findMany: async () => [] } } }));
vi.mock("@/components/suivi/acces", () => ({ commandeOuRefus: async () => COMMANDE }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => test.locale,
  getTranslations: async (namespace: string) => createTranslator({ locale: test.locale, messages: MESSAGES[test.locale] as typeof fr, namespace: namespace as "legal" }),
}));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children), usePathname: () => "/", useRouter: () => ({}) }));
vi.mock("@/i18n/server", () => ({ redirectTo: async () => null }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({}), usePathname: () => "/" }));
// Actions serveur des formulaires présents dans ces écrans : jamais appelées ici.
vi.mock("@/actions/contact", () => ({ sendContact: async () => ({}) }));
vi.mock("@/actions/newsletter", () => ({}));
vi.mock("@/actions/shop", () => ({ subscribeNewsletter: async () => ({}) }));
vi.mock("@/actions/payment", () => ({}));

const rendre = (element: ReactElement) =>
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: test.locale, messages: MESSAGES[test.locale], timeZone: "UTC" } as never, element)).replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
const params = Promise.resolve({ id: "c1" });
const ECRANS: Record<string, () => Promise<string>> = {
  "pied de page": async () => rendre(createElement(Footer, { settings: test.reglages, user: null } as never)),
  aide: async () => rendre(await HelpPage()),
  "mentions légales": async () => rendre(await LegalPage()),
  remerciement: async () => rendre((await ThanksPage({ params })) as ReactElement),
  "suivi de commande": async () => rendre(await OrderPage({ params })),
};
const offrir = async () => rendre(await GiftsPage({ searchParams: Promise.resolve({}) }));
const LANGUES: Locale[] = ["fr", "en", "mg"];

beforeEach(() => {
  test.locale = "fr";
  test.reglages = { ...REGLAGES };
});

describe("WhatsApp de la boutique", () => {
  it.each(Object.keys(ECRANS))("%s : rien tant que le numéro n'est pas renseigné", async (ecran) => {
    expect(await ECRANS[ecran]()).not.toMatch(/whatsapp|wa\.me/i);
  });

  it.each(["pied de page", "aide"])("%s : un lien vers la conversation, dans un nouvel onglet", async (ecran) => {
    test.reglages.whatsappNumber = "034 12 345 67";
    expect(await ECRANS[ecran]()).toMatch(/<a href="https:\/\/wa\.me\/261341234567" target="_blank" rel="noopener noreferrer"/);
  });

  it("pied de page : au-dessus de « Nous écrire »", async () => {
    test.reglages.whatsappNumber = "034 12 345 67";
    const html = await ECRANS["pied de page"]();
    expect(html.indexOf("wa.me")).toBeLessThan(html.indexOf("mailto:"));
  });

  it.each(["remerciement", "suivi de commande"].flatMap((ecran) => LANGUES.map((locale) => [ecran, locale] as const)))("%s, %s : le message porte le numéro de commande", async (ecran, locale) => {
    test.locale = locale;
    test.reglages.whatsappNumber = "034 12 345 67";
    const [, lien] = (await ECRANS[ecran]()).match(/<a href="(https:\/\/wa\.me\/261341234567\?text=[^"]+)" target="_blank" rel="noopener noreferrer"/) ?? [];
    expect(decodeURIComponent(lien.split("?text=")[1])).toBe(translateMail(locale)("order.whatsappMessage", { number: "AL-1234" }));
    expect(decodeURIComponent(lien)).toContain("AL-1234");
  });
});

describe("mentions légales", () => {
  it.each(LANGUES)("%s : ce qu'on sait, sans rien laisser à compléter", async (locale) => {
    test.locale = locale;
    const html = await ECRANS["mentions légales"]();
    expect(html).not.toMatch(/compléter|to be completed|hofenoina/i);
    expect(html).toContain("Alarobia");
    expect(html).toContain("boutique@exemple.mg");
    expect(html).toContain("Netlify, Inc., 101 2nd Street, San Francisco, CA 94105");
    expect(html).toContain("https://www.netlify.com");
  });

  it("donne le numéro WhatsApp quand il existe", async () => {
    test.reglages.whatsappNumber = "034 12 345 67";
    expect(await ECRANS["mentions légales"]()).toContain("WhatsApp : 034 12 345 67");
  });
});

describe("offrir à distance", () => {
  const LOIN = { fr: "Vous êtes loin ?", en: "Far away?", mg: "Lavitra ve ianao?" };

  it.each(LANGUES)("%s : promis seulement avec un Mobile Money ouvert", async (locale) => {
    test.locale = locale;
    const { livraison } = MESSAGES[locale].gifts;
    const ferme = await offrir();
    expect(ferme).not.toContain(LOIN[locale]);
    expect(ferme).not.toContain(livraison.titre);
    expect(ferme).toContain(livraison.texteLivreur);

    test.reglages.mvolaNumber = "034 00 123 45";
    const ouvert = await offrir();
    expect(ouvert).toContain(LOIN[locale]);
    expect(ouvert).not.toContain(livraison.texteLivreur);

    // Numéro gardé, mais moyen éteint : la commande ne le propose plus, la page non plus.
    test.reglages.mvolaOpen = false;
    expect(await offrir()).not.toContain(LOIN[locale]);
  });
});
