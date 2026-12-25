import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendContact } from "@/actions/contact";
import type { Locale } from "@/i18n/routing";
import { contactMail } from "../mail/contact-mail";
import { DEMO_VENDOR } from "../mail/order-mails";
import type { MailMessage } from "../mail/transport";
import { translateMail } from "../mail/translate";
import { CONTACT_MESSAGE_MAX, contactSchema } from "../schemas";

/*
 * « Écrivez-nous » (page d'aide) : validation, e-mail au vendeur, action serveur. L'envoi est simulé : le client ne doit
 * lire « envoyé » que si `sendMail` a répondu oui.
 */

const test = vi.hoisted(() => ({ locale: "fr", ip: "203.0.113.1", contactEmail: "boutique@exemple.mg" }));
const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn<(message: MailMessage) => Promise<boolean>>() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": test.ip }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (key: string, values?: Record<string, unknown>) => `${ns}.${key}${values ? ` ${Object.values(values).join(" ")}` : ""}`,
  getLocale: async () => test.locale,
}));
vi.mock("../settings", () => ({ getSettings: async () => ({ contactEmail: test.contactEmail }) }));
vi.mock("../mail/transport", async (importOriginal) => ({ ...(await importOriginal<typeof import("../mail/transport")>()), sendMail }));

describe("contactSchema", () => {
  const schema = contactSchema((key) => key);
  const errorsOf = (input: Record<string, unknown>) => {
    const result = schema.safeParse(input);
    return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
  };

  it("accepte un e-mail, mis en minuscules", () => {
    expect(schema.parse({ message: " Bonjour ", contact: " Rakoto@Exemple.mg " })).toEqual({ message: "Bonjour", contact: "rakoto@exemple.mg" });
  });
  it("accepte un numéro malgache, ramené à sa forme nationale", () => {
    expect(schema.parse({ message: "Bonjour", contact: "+261341234567" }).contact).toBe("034 12 345 67");
  });
  it("demande les deux champs", () => {
    expect(errorsOf({})).toEqual({ message: "required", contact: "required" });
    expect(errorsOf({ message: "  ", contact: " " })).toEqual({ message: "required", contact: "required" });
  });
  it("refuse un contact auquel on ne peut pas répondre", () => {
    for (const contact of ["Rakoto", "06 11 22 33 44", "rakoto@", "a@exemple.mg\nBcc: b@exemple.mg"]) expect(errorsOf({ message: "Bonjour", contact }), contact).toEqual({ contact: "contactInvalid" });
  });
  it("compte un retour à la ligne pour un caractère, comme le champ du navigateur", () => {
    const plein = `${"a".repeat(CONTACT_MESSAGE_MAX - 2)}\r\nb`;
    expect(schema.safeParse({ message: plein, contact: "a@exemple.mg" }).success).toBe(true);
    expect(errorsOf({ message: `${plein}c`, contact: "a@exemple.mg" })).toEqual({ message: "messageTooLong" });
  });
});

describe("contactMail", () => {
  const at = new Date("2026-12-25T21:30:00Z");
  const mail = (input: Partial<{ message: string; contact: string; locale: Locale }> = {}) => contactMail({ message: "Bonjour", contact: "rakoto@exemple.mg", locale: "mg", ...input }, { translate: translateMail, to: "boutique@exemple.mg", at });

  it("est en français pour le vendeur, avec le contact et la langue du client", () => {
    const { to, subject, html, text } = mail();
    expect(to).toBe("boutique@exemple.mg");
    expect(html).toContain('<html lang="fr">');
    expect(text).toContain("rakoto@exemple.mg");
    expect(text).toContain("Langue du site : malgache");
    expect(`${subject}${text}`).not.toContain("mail.contact");
  });
  it("répondre écrit au client s'il a laissé un e-mail ; pas de réponse possible vers un téléphone", () => {
    expect(mail().replyTo).toBe("rakoto@exemple.mg");
    expect(mail({ contact: "034 12 345 67" }).replyTo).toBeUndefined();
  });
  it("l'objet tient sur une ligne, à l'heure de Madagascar, sans rien de ce que le client a écrit (il est journalisé)", () => {
    const { subject } = mail({ message: "Secret\r\nBcc: x@exemple.mg" });
    expect(subject).toBe("Message reçu sur le site, 26 déc. 2026, 00:30");
  });
  it("échappe le texte du client dans le HTML, et n'en fait jamais un lien", () => {
    const { html, text } = mail({ message: "<img src=x onerror=alert(1)>\n\nhttps://exemple.mg {name}" });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x");
    expect(html).not.toContain("<a ");
    expect(text).toContain("<img src=x onerror=alert(1)>\n\nhttps://exemple.mg {name}");
  });
});

describe("sendContact", () => {
  let n = 0;
  beforeEach(() => {
    sendMail.mockReset().mockResolvedValue(true);
    test.locale = "fr";
    test.contactEmail = "boutique@exemple.mg";
    test.ip = `203.0.113.${++n}`;
  });
  const send = (fields: Record<string, string> = {}) => {
    const data = new FormData();
    for (const [name, value] of Object.entries({ message: "Bonjour", contact: "rakoto@exemple.mg", ...fields })) data.set(name, value);
    return sendContact({}, data);
  };

  it("envoie à l'adresse de contact des réglages, puis confirme", async () => {
    test.locale = "en";
    expect(await send()).toEqual({ ok: true, message: "notices.contactSent" });
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail.mock.calls[0][0]).toMatchObject({ to: "boutique@exemple.mg", replyTo: "rakoto@exemple.mg" });
    expect(sendMail.mock.calls[0][0].text).toContain("Langue du site : anglais");
  });
  it("adresse d'exemple des réglages, qui n'existe pas : au compte d'envoi", async () => {
    test.contactEmail = "bonjour@alarobia.example";
    await send();
    expect(sendMail.mock.calls[0][0].to).toBe(DEMO_VENDOR);
  });
  it("champs refusés : erreurs par champ, rien ne part", async () => {
    expect(await send({ message: "", contact: "Rakoto" })).toEqual({ error: "errors.formInvalid", fieldErrors: { message: "errors.required", contact: "errors.contactInvalid" } });
    expect(sendMail).not.toHaveBeenCalled();
  });
  it("envoi refusé : le dit, et donne l'adresse", async () => {
    sendMail.mockResolvedValueOnce(false);
    expect(await send()).toEqual({ error: "errors.contactNotSent boutique@exemple.mg" });
  });
  it("champ piège rempli : rien ne part, et aucun faux succès", async () => {
    expect(await send({ website: "https://spam.example" })).toEqual({ error: "errors.contactNotSent boutique@exemple.mg" });
    expect(sendMail).not.toHaveBeenCalled();
  });
  it("cinq envois réussis par heure et par adresse ; les refus ne comptent pas", async () => {
    sendMail.mockResolvedValueOnce(false);
    await send();
    await send({ contact: "" });
    for (let i = 0; i < 5; i++) expect((await send()).ok).toBe(true);
    expect((await send()).error).toMatch(/^errors\.rateLimited \d+$/);
    expect(sendMail).toHaveBeenCalledTimes(6);
  });
});
