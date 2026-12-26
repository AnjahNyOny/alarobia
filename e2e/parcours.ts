// Parcours de bout en bout, enchaînés comme un client puis le vendeur les vivent, dans une langue et sur un appareil.
// Partagé par `parcours.spec.ts` (ordinateur) et `parcours-mobile.spec.ts` (téléphone) : le projet « mobile » ne prend
// que les fichiers dont le nom contient « mobile », le projet « ordinateur » les ignore.
//
// Les libellés attendus sont lus dans `messages/<langue>.json` (fusionnés sur le français comme le fait l'application),
// les noms et prix des produits dans `prisma/catalog.mjs` : un parcours en malgache vérifie le malgache réel.
// Produits choisis parce qu'aucune autre spec ne les modifie (base partagée, rechargée une fois au début de la suite) :
// le café et la tasse Vato pour le parcours A, un favori différent par langue et par appareil pour le parcours B.
// La commande garde les noms français des produits et de la zone (décision de la tâche 2.6) : la confirmation et le
// back-office ne sont donc pas comparés aux noms traduits.
// `admin.spec.ts` supprime des zones de livraison et `paiement.spec.ts` change le numéro MVola : on ne suppose ni l'un ni
// l'autre, on lit la première zone proposée et le numéro affiché, puis on les recoupe d'un écran à l'autre.

import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { createTranslator } from "next-intl";
import { categories, products } from "../prisma/catalog.mjs";
import { mergeMessages, type Messages } from "../src/i18n/messages";
import { formatPrice, slugify } from "../src/lib/format";
import enMessages from "../messages/en.json";
import frMessages from "../messages/fr.json";
import mgMessages from "../messages/mg.json";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { attendrePeint, etabli, panneau, prix } from "./etabli";
import { ADMIN, CLIENT, CART_ADD_TIMEOUT, orderState, paymentCard, requeteCoupee } from "./helpers";

/** Base du serveur de test, pour ce que l'écran ne montre pas (la langue enregistrée avec une commande). */
const db = createDb(E2E_DATABASE_URL);

export const LOCALES = ["fr", "en", "mg"] as const;
export type Locale = (typeof LOCALES)[number];
export type Device = "ordinateur" | "mobile";
type Values = Record<string, string | number>;
type Translate = (key: string, values?: Values) => string;

const RAW: Record<Locale, Messages> = { fr: frMessages, en: enMessages, mg: mgMessages };
const messagesFor = (locale: Locale) => (locale === "fr" ? RAW.fr : mergeMessages(RAW.fr, RAW[locale]));

/** Traduction telle que l'application la produit (même socle, même moteur ICU). */
function translator(locale: Locale): Translate {
  const t = createTranslator({ locale, messages: messagesFor(locale) }) as unknown as (key: string, values?: Values) => string;
  return (key, values) => t(key, values);
}

/** Titre du suivi : le malgache y garde un mot sur une seule ligne par une balise, invisible à l'écran. */
const heading = (locale: Locale, moment: keyof typeof frMessages.order.moment) => (messagesFor(locale) as typeof frMessages).order.moment[moment].replace(/<\/?mot>/g, "");

const space = (text: string) => text.replace(/\s+/g, " ").trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Message traduit en expression régulière : les variables nommées dans `groups` deviennent ces motifs.
 * Espaces normalisés comme le fait Playwright avant de comparer un texte (espaces insécables compris).
 */
function pattern(t: Translate, key: string, groups: Record<string, string>) {
  const names = Object.keys(groups);
  let source = escape(space(t(key, Object.fromEntries(names.map((name, i) => [name, `@@${i}@@`])))));
  names.forEach((name, i) => (source = source.replace(`@@${i}@@`, groups[name])));
  return new RegExp(source);
}

/** Montant affiché (« 27 000 Ar », « Ar 27,000 ») en ariary ; le libellé « offerte » d'une livraison gratuite vaut 0. */
const ariary = (text: string) => Number(text.replace(/\D/g, "") || "0");
const price = (ar: number, locale: Locale) => formatPrice(ar * 100, "MGA", locale);

type CatalogEntry = { name: string; priceAr: number; custom?: { colors: string[]; surchargeAr: number }; en?: { name?: string }; mg?: { name?: string } };
function product(frenchName: string, locale: Locale) {
  const p = (products as unknown as CatalogEntry[]).find((candidate) => candidate.name === frenchName);
  if (!p) throw new Error(`produit absent du catalogue : ${frenchName}`);
  return { name: (locale !== "fr" && p[locale]?.name) || p.name, slug: slugify(p.name), priceAr: p.priceAr, custom: p.custom };
}
function aisle(slug: string, locale: Locale) {
  const c = categories.find((candidate) => candidate.slug === slug)!;
  return locale === "fr" ? c.name : c[locale].name;
}

// ── Contrôles faits à chaque écran ────────────────────────────────────────────────────────────────────────────

/** Espaces de premier niveau des messages : une clé affichée à la place d'un texte ressemble à « cart.title ». */
const NAMESPACES = Object.keys(RAW.fr);

function flatten(messages: Messages, prefix = ""): [string, string][] {
  return Object.entries(messages).flatMap(([key, value]): [string, string][] => (typeof value === "string" ? [[`${prefix}${key}`, value]] : flatten(value, `${prefix}${key}.`)));
}

const leftoversCache = new Map<Locale, { whole: string[]; parts: string[] }>();
/**
 * Textes français qui ne doivent pas apparaître sur une page en anglais ou en malgache : un texte resté en dur dans un
 * composant, ou un message retombé sur le français. Seuls ceux qui diffèrent dans la langue visée, et qu'aucun texte
 * de cette langue ne contient, sont cherchés. Message sans variable : comparé à chaque texte de la page en entier ;
 * avec variables ou balises : ses morceaux fixes d'au moins 12 caractères sont cherchés dans le texte de la page.
 */
function frenchLeftovers(locale: Locale) {
  if (!leftoversCache.has(locale)) leftoversCache.set(locale, computeLeftovers(locale));
  return leftoversCache.get(locale)!;
}
function computeLeftovers(locale: Locale): { whole: string[]; parts: string[] } {
  if (locale === "fr") return { whole: [], parts: [] };
  const target = flatten(messagesFor(locale)).map(([, value]) => space(value));
  const translated = new Set(target);
  const french = flatten(RAW.fr).filter(([key, value]) => {
    const local = space(String(key.split(".").reduce<Messages | string | undefined>((node, k) => (typeof node === "object" ? node[k] : undefined), messagesFor(locale))));
    // Exemples de saisie (« Antananarivo ville ») : une donnée de la base peut légitimement les reprendre.
    return !key.endsWith("Placeholder") && space(value) !== local;
  });
  const whole = french.map(([, value]) => space(value)).filter((value) => !/[{}<>]/.test(value) && value.length >= 3 && !translated.has(value));
  const parts = french
    .flatMap(([, value]) => (/[{}<>]/.test(value) ? value.split(/[{}<>#]/).map(space) : []))
    .filter((part) => part.length >= 12 && /\p{L}{3}/u.test(part) && !target.some((text) => text.includes(part)));
  return { whole: [...new Set(whole)], parts: [...new Set(parts)] };
}

/** Relève, au fil du parcours, les erreurs JavaScript, les erreurs de console et les réponses 5xx d'une page. */
function errorLog(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => !requeteCoupee(page, String(e)) && errors.push(`pageerror ${page.url()} : ${String(e).slice(0, 300)}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console ${page.url()} : ${m.text().slice(0, 300)}`));
  page.on("response", (r) => r.status() >= 500 && errors.push(`HTTP ${r.status()} ${r.url()}`));
  return () => errors.splice(0);
}

type Session = { page: Page; locale: Locale; device: Device; who: string; errors: () => string[] };

/**
 * Contrôles communs à chaque écran du parcours, en échec souple : le parcours continue et tous les défauts sont nommés.
 * Langue de la page et de l'adresse, liens internes dans la langue, aucune clé ni texte français à la place d'une
 * traduction, aucun défilement horizontal sur téléphone, aucune erreur depuis l'écran précédent.
 */
async function checkScreen(s: Session, where: string) {
  const label = `${s.locale}, ${s.device}, ${s.who} — ${where}`;
  await expect.soft(s.page.locator("html"), `${label} : <html lang>`).toHaveAttribute("lang", s.locale);
  expect.soft(new URL(s.page.url()).pathname, `${label} : adresse`).toMatch(new RegExp(`^/${s.locale}(/|$)`));
  const leftovers = frenchLeftovers(s.locale);
  const found = await s.page.evaluate(
    ({ locale, namespaces, whole, parts }) => {
      const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
      const texts: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (!parent || parent.closest("script, style, noscript, template") || !parent.checkVisibility()) continue;
        const text = normalize(node.textContent ?? "");
        if (text) texts.push(text);
      }
      const attributes = [...document.querySelectorAll("[aria-label], [placeholder], [alt], [title]")].flatMap((el) =>
        ["aria-label", "placeholder", "alt", "title"].map((name) => el.getAttribute(name)).filter((value): value is string => !!value).map(normalize),
      );
      const everything = [...texts, ...attributes, normalize(document.title)];
      const key = new RegExp(`(^|[^\\w@.])(${namespaces.join("|")})\\.[a-zA-Z]\\w*(\\.\\w+)*`);
      const keys = everything.filter((text) => key.test(text));
      const wholeSet = new Set(whole);
      // Aperçu du bandeau dans les réglages : la phrase du vendeur, en français et marquée comme telle, n'est pas un texte de l'interface.
      const previews = [...document.querySelectorAll<HTMLElement>('main [aria-hidden="true"][lang="fr"]')].map((el) => normalize(el.innerText)).filter(Boolean);
      const page = previews.reduce((text, preview) => text.replace(preview, ""), normalize(document.body.innerText));
      const french = [...everything.filter((text) => wholeSet.has(text)), ...parts.filter((part) => page.includes(part))];
      const prefix = (href: string) => href === `/${locale}` || /^\/(api|uploads|_next)\//.test(href) || new RegExp(`^/${locale}[/?#]`).test(href);
      const links = [
        ...[...document.querySelectorAll("a[href]:not([hreflang])")].map((a) => a.getAttribute("href")!),
        ...[...document.querySelectorAll("form[action]")].map((form) => form.getAttribute("action")!),
      ].filter((href) => href.startsWith("/") && !href.startsWith("//") && !prefix(href));
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      return { keys, french: [...new Set(french)], links: [...new Set(links)], overflow };
    },
    { locale: s.locale, namespaces: NAMESPACES, ...leftovers },
  );
  expect.soft(found.keys, `${label} : clés de traduction affichées`).toEqual([]);
  expect.soft(found.french, `${label} : textes restés en français`).toEqual([]);
  expect.soft(found.links, `${label} : liens sans le préfixe /${s.locale}`).toEqual([]);
  // 1 px toléré : à une densité d'écran fractionnaire (2,625 sur le Pixel 7), scrollWidth s'arrondit au pixel supérieur.
  if (s.device === "mobile") expect.soft(found.overflow, `${label} : défilement horizontal`).toBeLessThanOrEqual(1);
  expect.soft(s.errors(), `${label} : erreurs navigateur ou serveur`).toEqual([]);
}

/**
 * Capture pleine page, seulement si `PARCOURS_CAPTURES` désigne un dossier (relecture des écrans).
 * Depuis le haut de la page : sinon l'en-tête collant apparaît au milieu de la capture, là où la page défilait.
 */
async function capture(page: Page, name: string) {
  const dir = process.env.PARCOURS_CAPTURES;
  if (!dir) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

// ── Gestes communs ────────────────────────────────────────────────────────────────────────────────────────────

/** Ouvre le menu du téléphone si besoin et renvoie où chercher les liens de navigation de la boutique. */
async function storeNav(s: Session, t: Translate): Promise<Locator> {
  if (s.device === "mobile") {
    await s.page.getByRole("button", { name: t("nav.openMenu") }).click();
    return s.page.getByRole("dialog");
  }
  return s.page.getByRole("banner");
}

/** Ouvre la recherche de la boutique (bouton de l'en-tête, sur ordinateur comme sur téléphone) et renvoie son champ. */
async function storeSearch(s: Session, t: Translate): Promise<Locator> {
  const header = s.page.getByRole("banner");
  await header.getByRole("button", { name: t("nav.openSearch"), exact: true }).click();
  const box = header.getByRole("searchbox", { name: t("nav.search") });
  await expect(box).toBeFocused();
  return box;
}

/** Même chose dans le back-office : la barre latérale sur ordinateur, le menu sur téléphone. */
async function adminNav(s: Session, t: Translate): Promise<Locator> {
  if (s.device === "mobile") {
    await s.page.getByRole("button", { name: t("admin.nav.openMenu") }).click();
    return s.page.getByRole("dialog").getByRole("navigation", { name: t("admin.nav.label") });
  }
  return s.page.getByRole("navigation", { name: t("admin.nav.label") });
}

async function signIn(s: Session, t: Translate, account: { email: string; password: string }, landing: string) {
  await s.page.getByLabel(t("auth.email"), { exact: true }).fill(account.email);
  await s.page.getByLabel(t("auth.password"), { exact: true }).fill(account.password);
  await s.page.getByRole("button", { name: t("auth.signIn"), exact: true }).click();
  await s.page.waitForURL(new RegExp(`/${s.locale}${landing}$`));
}

/** Titres possibles de l'accueil du back-office, écrits dans la langue du parcours. */
function dashboardTitles(locale: Locale) {
  const { markup } = createTranslator({ locale, messages: messagesFor(locale) as typeof frMessages });
  const br = () => " ";
  const counts = Array.from({ length: 200 }, (_, i) => i + 1);
  return [markup("admin.dashboard.rien", { br }), ...counts.flatMap((n) => [markup("admin.dashboard.remplir", { n, br }), markup("admin.dashboard.verifierTitre", { n, br })])].map(space);
}

/** Le vendeur, sur son propre appareil : connexion, puis la commande retrouvée par son numéro dans la liste. */
async function vendorOpensOrder(s: Session, t: Translate, number: string) {
  await s.page.goto(`/${s.locale}/login`);
  await checkScreen(s, "connexion");
  await signIn(s, t, ADMIN, "/admin");
  // Le titre compte les haronas à remplir, ou les paiements à vérifier : leur nombre dépend des autres parcours.
  expect(dashboardTitles(s.locale)).toContain(space(await s.page.getByRole("heading", { level: 1 }).innerText()));
  await checkScreen(s, "tableau de bord");

  await (await adminNav(s, t)).getByRole("link", { name: new RegExp(`^${escape(t("admin.nav.orders"))}`) }).click();
  await s.page.waitForURL(new RegExp(`/${s.locale}/admin/orders$`));
  const search = s.page.getByRole("searchbox", { name: t("admin.orders.searchPlaceholder") });
  await search.fill(number);
  await search.press("Enter");
  await s.page.waitForURL(new RegExp(`/${s.locale}/admin/orders\\?q=${number}$`));
  // Tableau sur ordinateur, lignes empilées sur téléphone.
  const row = s.page.getByRole("main").getByRole(s.device === "mobile" ? "listitem" : "row").filter({ hasText: number });
  await expect(row).toHaveCount(1);
  return row;
}

/** Le colis est prêt : le vendeur le remet au livreur, avec le numéro de suivi. */
async function vendorShips({ page }: Session, t: Translate, tracking: string) {
  await expect(orderState(page)).toHaveText(t("admin.order.emballer.titre"));
  await page.getByLabel(t("admin.order.emballer.suivi"), { exact: true }).fill(tracking);
  await page.getByRole("button", { name: t("admin.order.emballer.parti"), exact: true }).click();
  await expect(orderState(page)).toHaveText(t("admin.order.route.titre"));
  await expect(page.getByText(t("admin.order.route.suiviNumero", { numero: tracking }), { exact: true })).toBeVisible();
}

/** Remplit l'adresse de livraison d'un client sans compte, avec une adresse malgache. */
async function fillGuestAddress(page: Page, t: Translate, email: string) {
  await orderField(page, t, "checkout.fullName").fill("Fara Randrianarisoa");
  await orderField(page, t, "checkout.phone").fill("034 21 654 98");
  await orderField(page, t, "checkout.email").fill(email);
  await orderField(page, t, "checkout.district").fill("Ambatonakanga");
  await orderField(page, t, "checkout.landmark").fill("Lot IVD 27 bis, portail vert");
}

/** Champ du formulaire de commande. Facultatif, son nom accessible se termine par « facultatif » dans la langue de la page. */
function orderField(page: Page, t: Translate, key: string) {
  const optional = key === "checkout.email" || key === "checkout.landmark";
  return page.getByRole("main").getByLabel(optional ? new RegExp(`^${escape(t(key))}`) : t(key), { exact: true });
}

/** Le bouton du formulaire : il dit le moyen de paiement sur ordinateur ; dans la barre du téléphone, le montant et ce moyen sont à côté. */
async function placeOrder({ page, device }: Session, t: Translate, label: string, by: string, total: string) {
  if (device === "ordinateur") return page.getByRole("button", { name: label, exact: true }).click();
  const button = page.getByRole("button", { name: t("checkout.order"), exact: true });
  await expect(button).toBeInViewport();
  await expect(button.locator("xpath=..")).toContainText(space(total));
  await expect(button.locator("xpath=..")).toContainText(space(by));
  await button.click();
}

/** Attend la confirmation et renvoie l'adresse du suivi, celle des e-mails. */
async function orderPlaced(page: Page, locale: Locale) {
  await page.waitForURL(new RegExp(`/${locale}/order/c\\w+/thanks$`));
  return page.url().replace(/\/thanks$/, "");
}

/** Zone et total de la page de commande : la première zone proposée est choisie d'office. */
async function checkoutTotals(page: Page, t: Translate) {
  const zones = page.getByRole("group", { name: t("delivery.legend") });
  await expect(zones.getByRole("radio").first()).toBeChecked();
  const main = page.getByRole("main");
  const shipping = await main.getByText(t("cart.shipping"), { exact: true }).locator("xpath=following-sibling::dd[1]").innerText();
  const total = await main.locator("dd[aria-live]").innerText();
  return { shippingAr: shipping.trim() === t("delivery.free") ? 0 : ariary(shipping), totalAr: ariary(total) };
}

// ── Parcours A : client sans compte, Mobile Money, puis le vendeur ───────────────────────────────────────────

/** Bouton d'achat d'un produit vendu tel quel : il écrit le total. */
const addButton = (page: Page, t: Translate, item: { priceAr: number }, locale: Locale) => page.getByRole("button", { name: t("fiche.achat.ajouter", { prix: price(item.priceAr, locale) }), exact: true });

/** Un mot de la langue pour trouver le café par la recherche de l'en-tête. */
const COFFEE_WORD: Record<Locale, string> = { fr: "café", en: "coffee", mg: "kafe" };
const FIRST_NAME: Record<Locale, string> = { fr: "Anjah", en: "Tiana", mg: "Fanja" };

export async function guestMobileMoney({ browser, page, locale, device }: { browser: Browser; page: Page; locale: Locale; device: Device }) {
  const t = translator(locale);
  const client: Session = { page, locale, device, who: "client", errors: errorLog(page) };
  const coffee = product("Café en grains des Hautes Terres", locale);
  const mug = product("Tasse en grès Vato", locale);
  const firstName = FIRST_NAME[locale];
  const mugUnitAr = mug.priceAr + mug.custom!.surchargeAr;
  const subtotalAr = coffee.priceAr + mugUnitAr;
  const side = t("customizer.sides.front");
  const design = space(t("creation.resume.label", { details: `${t("creation.resume.devant.impression")}, ${t("creation.resume.texte", { texte: firstName })}` }));
  let number = "";
  let totalAr = 0;
  let merchantNumber = "";
  let orderUrl = "";
  // Adresse longue mais réaliste (les noms malgaches le sont) : elle est recopiée en entier sur la confirmation,
  // et dépassait de l'écran d'un téléphone avant que le paragraphe ne puisse la couper.
  const email = `razafindrakoto.voahirana.${locale}${device === "mobile" ? "m" : "o"}${Date.now() % 100_000}@example.com`;
  const reference = `MP${Date.now().toString(36).toUpperCase()}`;
  const tracking = `6A${Date.now().toString().slice(-11)}`;

  await test.step("accueil, puis recherche par l'en-tête", async () => {
    await page.goto(`/${locale}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("home.title"));
    await checkScreen(client, "accueil");
    const search = await storeSearch(client, t);
    await search.fill(COFFEE_WORD[locale]);
    await search.press("Enter");
    await page.waitForURL(new RegExp(`/${locale}/products\\?q=`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("catalog.results", { q: COFFEE_WORD[locale] }));
    await checkScreen(client, "résultats de la recherche");
  });

  await test.step("fiche simple : ajout au panier", async () => {
    await page.getByRole("link", { name: coffee.name, exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/products/${coffee.slug}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(coffee.name);
    await expect(page.getByText(price(coffee.priceAr, locale), { exact: true }).first()).toBeVisible();
    await checkScreen(client, "fiche du café");
    await addButton(page, t, coffee, locale).click();
    const drawer = page.getByRole("dialog", { name: t("cart.title") });
    await expect(drawer.getByRole("link", { name: coffee.name, exact: true })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    await checkScreen(client, "tiroir du panier, café ajouté");
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  await test.step("tasse personnalisable : un prénom, ajout au panier", async () => {
    const kitchen = aisle("cuisine", locale);
    // Les rayons sont dans le catalogue, où mène la navigation de l'en-tête.
    await (await storeNav(client, t)).getByRole("link", { name: t("nav.customize"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/products$`));
    await page.getByRole("navigation", { name: t("catalog.aisles") }).getByRole("link", { name: kitchen, exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/products\\?category=cuisine$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(kitchen);
    await checkScreen(client, "rayon Cuisine");
    await page.getByRole("link", { name: mug.name, exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/products/${mug.slug}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(mug.name);
    await checkScreen(client, "fiche de la tasse");

    await attendrePeint(page);
    const workbench = etabli(page);
    await workbench.getByRole("tab", { name: t("etabli.onglets.texte"), exact: true }).click();
    await panneau(page).getByRole("button", { name: t("etabli.texte.ajouter"), exact: true }).click();
    await panneau(page).getByLabel(new RegExp(`^${escape(t("etabli.texte.champ"))}`)).fill(firstName);
    // La tasse et son impression : le prix final, avant d'aller plus loin.
    await expect(prix(page)).toHaveText(space(price(mugUnitAr, locale)));
    await checkScreen(client, "L'établi, prénom écrit");
    await workbench.getByRole("button", { name: t("etabli.suite.relire"), exact: true }).click();
    const review = page.getByRole("region", { name: t("etabli.relire.titre"), exact: true });
    await expect(review.getByText(firstName, { exact: true })).toBeVisible();
    await expect(review.getByText(price(mug.custom!.surchargeAr, locale))).toBeVisible();
    await expect(review.getByText(t("etabli.relire.nonRepris"), { exact: true })).toBeVisible();
    await checkScreen(client, "L'établi, relecture");
    // Le bouton est plus court sur un écran étroit.
    await workbench.getByRole("button", { name: t(device === "mobile" ? "etabli.suite.mettreCourt" : "etabli.suite.mettre"), exact: true }).click();
    const drawer = page.getByRole("dialog", { name: t("cart.title") });
    await expect(drawer.getByText(design, { exact: true })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    await expect(drawer.getByRole("listitem")).toHaveCount(2);
    // L'aperçu dessiné remplace la photo du produit dans la ligne personnalisée.
    await expect(drawer.locator('img[src*="perso-"]')).toHaveCount(1);
    await expect(drawer.getByText(price(subtotalAr, locale), { exact: true })).toBeVisible();
    await checkScreen(client, "tiroir du panier, tasse ajoutée");
    await drawer.getByRole("link", { name: t("cart.view"), exact: true }).click();
  });

  await test.step("panier : deux lignes, aperçu de la tasse, totaux", async () => {
    await page.waitForURL(new RegExp(`/${locale}/cart$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("cart.title"));
    const lines = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("link", { name: new RegExp(`^(${escape(coffee.name)}|${escape(mug.name)})$`) }) });
    await expect(lines).toHaveCount(2);
    const mugLine = lines.filter({ hasText: mug.name });
    await expect(mugLine.getByText(design, { exact: true })).toBeVisible();
    await expect(mugLine.locator('img[src*="perso-"]')).toBeVisible();
    await expect(mugLine.getByText(price(mugUnitAr, locale), { exact: true })).toBeVisible();
    await expect(lines.filter({ hasText: coffee.name }).getByText(price(coffee.priceAr, locale), { exact: true })).toBeVisible();
    const main = page.getByRole("main");
    // Le total des objets une seule fois : dans le panneau sur ordinateur, dans la barre du bas sur téléphone.
    await expect(main.getByText(price(subtotalAr, locale), { exact: true }).filter({ visible: true })).toHaveCount(1);
    await expect(main.getByText(t("cart.withDelivery"), { exact: true })).toBeVisible();
    await checkScreen(client, "panier");
    const checkout = main.getByRole("link", { name: t("cart.checkout"), exact: true });
    if (device === "mobile") await expect(checkout).toBeInViewport();
    await checkout.click();
  });

  await test.step("commande sans compte : adresse malgache, première zone, MVola", async () => {
    await page.waitForURL(new RegExp(`/${locale}/checkout$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("checkout.title"));
    await checkScreen(client, "commande, formulaire vide");
    await fillGuestAddress(page, t, email);
    await page.getByRole("radio", { name: /^MVola/ }).check();
    const totals = await checkoutTotals(page, t);
    totalAr = totals.totalAr;
    expect(totalAr, "total de la commande = articles + livraison de la première zone").toBe(subtotalAr + totals.shippingAr);
    await checkScreen(client, "commande, formulaire rempli");
    await placeOrder(client, t, t("payment.submit", { operator: "MVola" }), t("checkout.payBy", { operator: "MVola" }), price(totalAr, locale));
    orderUrl = await orderPlaced(page, locale);
    // Les e-mails de la commande partiront dans la langue où elle a été passée (PLAN.md 7.11).
    const saved = await db.order.findUniqueOrThrow({ where: { id: new URL(orderUrl).pathname.split("/").pop() }, select: { locale: true } });
    expect(saved.locale, "langue enregistrée avec la commande").toBe(locale);
  });

  await test.step("confirmation : montant, numéro du vendeur, référence", async () => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${t("order.thanks")} ${t("order.thanksName", { name: "Fara" })}`);
    const panel = paymentCard(page);
    await expect(panel.getByRole("heading")).toHaveText(t("order.pay.title", { amount: price(totalAr, locale) }));
    // La tasse porte un prénom : on la fabrique.
    await expect(panel.getByText(t("order.pay.lead", { operator: "MVola", custom: "yes" }), { exact: true })).toBeVisible();
    const keyValue = (label: string) => panel.getByText(label, { exact: true }).locator("xpath=following-sibling::dd[1]/span[1]");
    merchantNumber = space(await keyValue(t("order.pay.number")).innerText());
    // Réseau MVola : 034 ou 038, écrit sous sa forme nationale.
    expect(merchantNumber).toMatch(/^03[48] \d\d \d\d\d \d\d$/);
    number = (await keyValue(t("order.pay.reference")).innerText()).trim();
    expect(number).toMatch(/^AL-\d{6}$/);
    for (const name of ["order.pay.copyNumber", "order.pay.copyReference"]) await expect(panel.getByRole("button", { name: t(name), exact: true })).toBeVisible();
    await expect(panel.getByText(pattern(t, "order.pay.byIfPaid", { date: ".+" }))).toBeVisible();
    await checkScreen(client, "confirmation");
    await capture(page, `A-${locale}-${device}-confirmation`);

    await panel.getByText(t("order.pay.sent"), { exact: true }).click();
    await panel.getByLabel(t("payment.referenceLabel"), { exact: true }).fill(reference.toLowerCase());
    await panel.getByRole("button", { name: t("payment.referenceSubmit"), exact: true }).click();
    await expect(panel.getByText(t("notices.referenceSaved"), { exact: true })).toBeVisible();
    await expect(panel.getByRole("heading")).toHaveText(t("order.pay.checkTitle", { amount: price(totalAr, locale), operator: "MVola" }));
    await expect(panel.getByText(reference).first()).toBeVisible();
    await expect(panel.getByRole("button", { name: t("payment.referenceUpdate"), exact: true })).toBeVisible();
    await checkScreen(client, "référence déclarée");

    await panel.getByRole("link", { name: t("order.follow"), exact: true }).click();
    await page.waitForURL(orderUrl);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("order.moment.aVerifier"));
    await expect(page.getByText(email)).toHaveCount(0);
    await expect(page.getByText(design, { exact: true })).toBeVisible();
    await checkScreen(client, "suivi, paiement à vérifier");
  });

  const vendorContext = await browser.newContext();
  const vendorPage = await vendorContext.newPage();
  const vendor: Session = { page: vendorPage, locale, device, who: "vendeur", errors: errorLog(vendorPage) };
  try {
    await test.step("le vendeur repère la commande « référence à vérifier »", async () => {
      const row = await vendorOpensOrder(vendor, t, number);
      await expect(row).toContainText(t("admin.etats.verifier"));
      if (device === "ordinateur") {
        await expect(row).toContainText(t("admin.orders.numberItems", { number, count: 2 }));
        await expect(row).toContainText("MVola");
      }
      await expect(row).toContainText(space(price(totalAr, locale)));
      await checkScreen(vendor, "liste des commandes");
      await row.getByRole("link", { name: "Fara Randrianarisoa", exact: true }).click();
      await vendorPage.waitForURL(new RegExp(`/${locale}/admin/orders/c\\w+$`));
    });

    await test.step("détail : article personnalisé et fichier d'impression", async () => {
      await expect(vendorPage.getByRole("heading", { level: 1 })).toHaveText("Fara Randrianarisoa");
      await expect(vendorPage.getByText(space(t("admin.order.phrase", { number, count: 2 })))).toBeVisible();
      await expect(orderState(vendorPage)).toHaveText(t("admin.order.verifier.titre"));
      await expect(vendorPage.locator("li[data-item]")).toHaveCount(2);
      const custom = vendorPage.locator("li[data-customized]");
      await expect(custom).toHaveCount(1);
      const template = t("admin.customization.templates.mug");
      await expect(custom.getByRole("img", { name: t("admin.order.custom.preview", { template, side }), exact: true })).toBeVisible();
      await expect(custom.locator("[data-print-text]")).toHaveText(firstName);
      await expect(custom.getByRole("heading", { level: 2 })).toHaveText("Tasse en grès Vato");
      await custom.getByText(t("admin.order.article.details"), { exact: true }).click();
      await expect(custom.getByRole("region", { name: side, exact: true }).getByText(t("admin.order.creation.techniques.impression"), { exact: true })).toBeVisible();
      await expect(custom.getByText(price(mugUnitAr, locale), { exact: true })).toBeVisible();
      const download = custom.getByRole("link", { name: t("admin.make.fichiers.print", { broderie: "non" }), exact: true });
      const printed = await vendorPage.request.get((await download.getAttribute("href"))!);
      expect(printed.status()).toBe(200);
      expect(printed.headers()["content-type"]).toBe("image/png");
      // Signature PNG : c'est bien une image, pas une page d'erreur servie avec le bon type.
      expect((await printed.body()).subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      await expect(vendorPage.getByText(reference, { exact: true })).toBeVisible();
      await expect(vendorPage.getByText(t("admin.order.verifier.regarder"), { exact: true })).toBeVisible();
      await checkScreen(vendor, "détail de la commande");
      await capture(vendorPage, `A-${locale}-${device}-back-office`);
    });

    await test.step("le vendeur confirme le paiement, fabrique la tasse, puis expédie", async () => {
      await vendorPage.getByRole("button", { name: t("admin.order.verifier.arrive"), exact: true }).click();
      await expect(orderState(vendorPage)).toHaveText(t("admin.order.fabriquer.titre"));
      await expect(vendorPage.getByText(pattern(t, "admin.order.paiement.confirme", { quand: ".+" }))).toBeVisible();
      await checkScreen(vendor, "paiement confirmé");
      // Rien ne part tant que la tasse au prénom du client n'est pas cochée, puis la commande validée.
      const validate = vendorPage.getByRole("button", { name: t("admin.order.fabriquer.valider"), exact: true });
      await expect(validate).toBeDisabled();
      await expect(vendorPage.getByRole("button", { name: t("admin.order.emballer.parti") })).toHaveCount(0);
      await vendorPage.getByRole("button", { name: t("admin.make.objetDe", { texte: t("admin.make.fait"), objet: "Tasse en grès Vato", nom: "Fara" }), exact: true }).click();
      await expect(orderState(vendorPage)).toHaveText(t("admin.order.fabriquer.aValider"));
      await checkScreen(vendor, "objet fabriqué");
      await validate.click();
      await vendorShips(vendor, t, tracking);
      await checkScreen(vendor, "commande expédiée");
    });

    await test.step("le numéro donné au client est celui des réglages", async () => {
      await (await adminNav(vendor, t)).getByRole("link", { name: t("admin.nav.settings"), exact: true }).click();
      await vendorPage.waitForURL(new RegExp(`/${locale}/admin/settings$`));
      // Champ facultatif : son nom accessible se termine par « facultatif » dans la langue de la page.
      await expect(vendorPage.getByLabel(new RegExp(`^${escape(t("admin.settings.number", { operator: "MVola" }))}`))).toHaveValue(merchantNumber);
      await checkScreen(vendor, "réglages");
    });
  } finally {
    await vendorContext.close();
  }

  await test.step("le client revient sur le suivi : paiement reçu, en route, numéro de suivi", async () => {
    await page.goto(orderUrl);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading(locale, "enRoute"));
    await expect(page.getByText(t("order.payBy", { amount: price(totalAr, locale), operator: "MVola" }), { exact: true })).toBeVisible();
    await expect(page.locator("dt").getByText(t("order.paid"), { exact: true })).toBeVisible();
    await expect(page.locator("#paiement-titre")).toHaveCount(0);
    await expect(page.getByText(tracking, { exact: true })).toBeVisible();
    await checkScreen(client, "suivi après expédition");
  });
}

// ── Parcours B : client avec compte, paiement à la livraison ─────────────────────────────────────────────────

/**
 * Un favori différent par langue et par appareil : aucun parcours ne trouve le cœur déjà rempli par un autre, même si
 * l'un d'eux s'arrête avant de le retirer. Produits vendus tels quels, sans taille : un objet à personnaliser passe par L'établi.
 */
const FAVORITE: Record<Device, Record<Locale, string>> = {
  ordinateur: { fr: "Casque Mono filaire", en: "Écouteurs Pulse", mg: "Lunettes de soleil Sorrente" },
  mobile: { fr: "Montre Lisière 36", en: "Panier tressé Soa", mg: "Sérum Éclat à la vitamine C" },
};

export async function accountCashOnDelivery({ browser, page, locale, device }: { browser: Browser; page: Page; locale: Locale; device: Device }) {
  const t = translator(locale);
  const client: Session = { page, locale, device, who: "client", errors: errorLog(page) };
  const favorite = product(FAVORITE[device][locale], locale);
  const tracking = `6B${Date.now().toString().slice(-11)}`;
  let number = "";
  let totalAr = 0;
  let orderUrl = "";

  await test.step("connexion depuis l'en-tête", async () => {
    await page.goto(`/${locale}`);
    await checkScreen(client, "accueil");
    await (await storeNav(client, t)).getByRole("link", { name: t("nav.signIn"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/login$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("auth.title"));
    await checkScreen(client, "connexion");
    await signIn(client, t, CLIENT, "/account");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(pattern(t, "account.hello", { name: ".+" }));
    await checkScreen(client, "espace client");
  });

  await test.step("favori depuis le catalogue", async () => {
    await (await storeNav(client, t)).getByRole("link", { name: t("nav.customize"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/products$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("boutique.titre"));
    await checkScreen(client, "catalogue");
    // La vitrine ne montre que quelques objets vendus tels quels : on cherche celui-ci par son nom.
    const search = await storeSearch(client, t);
    await search.fill(favorite.name);
    await search.press("Enter");
    await page.waitForURL(new RegExp(`/${locale}/products\\?q=`));
    const heart = page.getByRole("button", { name: t("card.addWish", { name: favorite.name }), exact: true });
    // On attend la réponse de l'action : le cœur se remplit avant que la base ne soit écrite.
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && r.ok()), heart.click()]);
    await expect(page.getByRole("button", { name: t("card.removeWish", { name: favorite.name }), exact: true })).toHaveAttribute("aria-pressed", "true");
    // Les favoris se trouvent dans l'espace client, sur ordinateur comme sur téléphone.
    await (await storeNav(client, t)).getByRole("link", { name: t("nav.account"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/account$`));
    await page.getByRole("navigation", { name: t("account.nav") }).getByRole("link", { name: t("account.wishlistTitle"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/account/wishlist$`));
    await expect(page.getByRole("heading", { level: 2, name: t("account.wishlistTitle"), exact: true })).toBeVisible();
    await checkScreen(client, "favoris");
  });

  await test.step("commande du favori, adresse enregistrée, paiement à la livraison", async () => {
    await page.getByRole("link", { name: favorite.name, exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/products/${favorite.slug}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(favorite.name);
    await checkScreen(client, "fiche du favori");
    await addButton(page, t, favorite, locale).click();
    const drawer = page.getByRole("dialog", { name: t("cart.title") });
    await expect(drawer.getByRole("link", { name: favorite.name, exact: true })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    await drawer.getByRole("link", { name: t("cart.checkout"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/checkout$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("checkout.title"));
    // L'adresse du compte est proposée d'office.
    await expect(orderField(page, t, "checkout.email")).toHaveValue(CLIENT.email);
    for (const key of ["checkout.fullName", "checkout.phone", "checkout.district", "checkout.landmark"]) await expect(orderField(page, t, key), key).not.toHaveValue("");
    await page.getByRole("radio", { name: t("payment.cod"), exact: true }).check();
    const totals = await checkoutTotals(page, t);
    totalAr = totals.totalAr;
    expect(totalAr, "total de la commande = article + livraison de la première zone").toBe(favorite.priceAr + totals.shippingAr);
    await checkScreen(client, "commande");
    await placeOrder(client, t, t("payment.codSubmit"), t("payment.codBy"), price(totalAr, locale));
    orderUrl = await orderPlaced(page, locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(pattern(t, "order.thanks", {}));
    const panel = paymentCard(page);
    await expect(panel.getByRole("heading")).toHaveText(t("order.pay.codTitle", { amount: price(totalAr, locale) }));
    await expect(panel.getByText(/MVola|Orange Money|Airtel Money/)).toHaveCount(0);
    number = (await panel.getByText(/^AL-\d{6}$/).innerText()).trim();
    await checkScreen(client, "confirmation");
  });

  await test.step("l'espace client montre la commande en attente", async () => {
    // Le pied de page a un lien du même nom.
    await page.getByRole("main").getByRole("link", { name: t("order.follow"), exact: true }).click();
    await page.waitForURL(orderUrl);
    await page.getByRole("main").getByRole("link", { name: t("order.back"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/account#commandes$`));
    const row = page.getByRole("link", { name: new RegExp(number) });
    await expect(row).toContainText(t("status.PENDING"));
    await expect(row).toContainText(space(price(totalAr, locale)));
    await checkScreen(client, "mes commandes");
    await row.click();
    await page.waitForURL(orderUrl);
    await expect(page.getByText(t("order.heading", { number }), { exact: true })).toBeVisible();
    await expect(page.getByText(t("order.payCash", { amount: price(totalAr, locale) }), { exact: true })).toBeVisible();
    await checkScreen(client, "détail de la commande");
  });

  await test.step("le favori se retire depuis la liste", async () => {
    await (await storeNav(client, t)).getByRole("link", { name: t("nav.account"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/account$`));
    await page.getByRole("navigation", { name: t("account.nav") }).getByRole("link", { name: t("account.wishlistTitle"), exact: true }).click();
    await page.waitForURL(new RegExp(`/${locale}/account/wishlist$`));
    const heart = page.getByRole("button", { name: t("card.removeWish", { name: favorite.name }), exact: true });
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && r.ok()), heart.click()]);
    await page.reload();
    await expect(page.getByRole("link", { name: favorite.name, exact: true })).toHaveCount(0);
    await checkScreen(client, "favoris après retrait");
  });

  const vendorContext = await browser.newContext();
  const vendorPage = await vendorContext.newPage();
  const vendor: Session = { page: vendorPage, locale, device, who: "vendeur", errors: errorLog(vendorPage) };
  try {
    await test.step("le vendeur expédie la commande payable à la livraison", async () => {
      const row = await vendorOpensOrder(vendor, t, number);
      // Payable à la livraison : rien à vérifier avant de préparer le colis.
      await expect(row).toContainText(t("admin.etats.emballer"));
      if (device === "ordinateur") await expect(row).toContainText(t("admin.orders.onDelivery"));
      await row.getByRole("link").click();
      await vendorPage.waitForURL(new RegExp(`/${locale}/admin/orders/c\\w+$`));
      await expect(vendorPage.getByText(t("admin.order.paiement.especes", { montant: price(totalAr, locale) }))).toBeVisible();
      await expect(vendorPage.getByRole("button", { name: t("admin.order.verifier.arrive") })).toHaveCount(0);
      await checkScreen(vendor, "détail de la commande");
      await vendorShips(vendor, t, tracking);
      await checkScreen(vendor, "commande expédiée");
    });
  } finally {
    await vendorContext.close();
  }

  await test.step("le client voit sa commande expédiée", async () => {
    await page.goto(`/${locale}/account`);
    const row = page.getByRole("link", { name: new RegExp(number) });
    await expect(row).toContainText(t("status.SHIPPED"));
    await checkScreen(client, "mes commandes après expédition");
    await row.click();
    await page.waitForURL(orderUrl);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading(locale, "enRoute"));
    await expect(page.getByText(tracking, { exact: true })).toBeVisible();
    await checkScreen(client, "commande expédiée");
    await capture(page, `B-${locale}-${device}-espace-client`);
  });
}
