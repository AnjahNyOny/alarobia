import { z } from "zod";
import { normalizePhone, PROVINCES } from "./address";
import { GIFT_MESSAGE_MAX, MAX_ORDER_CENTS } from "./constants";
import { parseAmountToCents } from "./format";
import { estMercredi, lireJour } from "./wednesday";

/** Traducteur de l'espace de noms "errors" (getTranslations côté serveur). */
export type ErrorT = (key: string, values?: Record<string, string | number>) => string;

/** Schémas de validation dont les messages sont dans la langue du visiteur. */
export function makeSchemas(t: ErrorT) {
  const required = (max = 120) => z.string().trim().min(1, t("required")).max(max);
  const email = z.string().trim().toLowerCase().pipe(z.email(t("emailInvalid")));
  const password = z.string().min(8, t("passwordMin")).max(100);
  const name = z.string().trim().min(2, t("nameRequired")).max(80);
  // Tout numéro malgache est accepté, puis ramené à la forme « 034 12 345 67 ».
  const phone = z.preprocess((v) => normalizePhone(typeof v === "string" ? v : ""), z.string(t("phoneInvalid")));
  const address = z.object({
    fullName: required(),
    phone,
    line1: required(200),
    district: required(80),
    city: required(),
    province: z.enum(PROVINCES, t("provinceRequired")),
    postalCode: z.string().trim().regex(/^(\d{3})?$/, t("postalCodeInvalid")).default(""),
    /** Repère pour le livreur. */
    line2: z.string().trim().max(200).default(""),
  });
  const coche = z.preprocess((v) => v === "on", z.boolean());
  /** La commande : qui reçoit, où, et pour un cadeau qui l'offre. Les champs du cadeau ne sont lus que si la case est cochée. */
  const order = z
    .object({
      fullName: required(),
      phone,
      /** Quartier ou ville. */
      district: required(120),
      /** Repère pour le livreur. */
      line2: z.string().trim().max(200).default(""),
      /** Facultatif : c'est le téléphone qui sert à joindre le client. */
      email: z
        .string()
        .trim()
        .toLowerCase()
        .refine((v) => v === "" || z.email().safeParse(v).success, t("emailInvalid"))
        .default(""),
      gift: coche,
      senderName: z.string().trim().max(120).default(""),
      senderPhone: z.string().trim().max(40).default(""),
      giftAnonymous: coche,
      /** Mot recopié à la main sur une carte. Un retour à la ligne arrive en deux caractères du navigateur, qui n'en compte qu'un. */
      giftMessage: z
        .string()
        .transform((v) => v.replace(/\r\n?/g, "\n").trim())
        .pipe(z.string().max(GIFT_MESSAGE_MAX, t("giftMessageLong", { max: GIFT_MESSAGE_MAX })))
        .default(""),
      giftNoPrices: coche,
    })
    .transform((o, ctx) => {
      if (!o.gift) return { ...o, senderName: "", senderPhone: "", giftAnonymous: false, giftMessage: "", giftNoPrices: false };
      const senderPhone = normalizePhone(o.senderPhone);
      if (!o.senderName) ctx.addIssue({ code: "custom", path: ["senderName"], message: t("required") });
      if (!senderPhone) ctx.addIssue({ code: "custom", path: ["senderPhone"], message: t("phoneInvalid") });
      return { ...o, senderPhone: senderPhone ?? "" };
    });
  return { required, email, password, name, phone, address, order };
}

const days = (msg: string) => z.coerce.number(msg).int(msg).min(0, msg).max(60, msg);

/** Zone de livraison saisie dans le back-office. `t` est le traducteur de « admin.errors » : les messages sont dans la langue de l'interface. */
export function zoneSchema(t: ErrorT) {
  return z
    .object({
      name: z.string().trim().min(2, t("nameRequired")).max(60, t("tooLong", { max: 60 })),
      nameEn: z.string().trim().max(60, t("tooLong", { max: 60 })).default(""),
      nameMg: z.string().trim().max(60, t("tooLong", { max: 60 })).default(""),
      price: z
        .string()
        .transform((v) => parseAmountToCents(v))
        .refine((n) => Number.isInteger(n) && n >= 0 && n <= MAX_ORDER_CENTS, t("zoneRateInvalid")),
      minDays: days(t("daysInvalid")),
      maxDays: days(t("daysInvalid")),
      position: z.coerce.number().int().min(0).default(0),
      active: z.string().optional(),
    })
    .refine((zone) => zone.maxDays >= zone.minDays, { path: ["maxDays"], message: t("daysOrder") })
    .transform(({ price, active, ...zone }) => ({ ...zone, priceCents: price, active: active === "on" }));
}

export const WEDNESDAY_TITLE_MAX = 60;

/** Choix d'un mercredi (page « Ce mercredi »). `t` : traducteur de « admin ». La date sort à minuit UTC, comme la base la range. */
export function wednesdaySchema(t: ErrorT) {
  const title = z.string().trim().max(WEDNESDAY_TITLE_MAX, t("errors.tooLong", { max: WEDNESDAY_TITLE_MAX })).default("");
  return z.object({
    date: z.string().transform((iso, ctx) => {
      const date = lireJour(iso);
      if (date && estMercredi(date)) return date;
      ctx.addIssue({ code: "custom", message: date ? t("wednesday.errors.notWednesday") : t("errors.dateInvalid") });
      return z.NEVER;
    }),
    productId: z.string(t("wednesday.errors.productRequired")).min(1, t("wednesday.errors.productRequired")),
    title,
    titleEn: title,
    titleMg: title,
  });
}

export const ISSUE_SUBJECT_MAX = 150;
export const ISSUE_BODY_MAX = 20_000;

/**
 * Lettre d'information rédigée dans le back-office (PLAN.md 7.14). `t` : traducteur de « admin.errors ». L'objet devient
 * un en-tête d'e-mail : ses retours à la ligne (formulaire bricolé) sont ramenés à des espaces. Le texte garde ses lignes
 * vides, qui séparent les paragraphes ; les fins de ligne Windows sont unifiées.
 */
export function issueSchema(t: ErrorT) {
  return z.object({
    subject: z
      .string()
      .default("")
      .transform((s) => s.replace(/\s+/g, " ").trim())
      .pipe(z.string().min(1, t("issueSubjectRequired")).max(ISSUE_SUBJECT_MAX, t("tooLong", { max: ISSUE_SUBJECT_MAX }))),
    body: z
      .string()
      .default("")
      .transform((s) => s.replace(/\r\n?/g, "\n").trim())
      .pipe(z.string().min(1, t("issueBodyRequired")).max(ISSUE_BODY_MAX, t("tooLong", { max: ISSUE_BODY_MAX }))),
  });
}

export const CONTACT_MESSAGE_MAX = 2000;

/**
 * « Écrivez-nous » (page d'aide). `contact` : un e-mail, ou un numéro malgache ramené à la forme « 034 12 345 67 ».
 * Les fins de ligne Windows, que le formulaire ajoute à l'envoi, ne comptent que pour un caractère, comme dans le champ.
 */
export function contactSchema(t: ErrorT) {
  const text = z.string().default("");
  return z.object({
    message: text
      .transform((s) => s.replace(/\r\n?/g, "\n").trim())
      .pipe(z.string().min(1, t("required")).max(CONTACT_MESSAGE_MAX, t("messageTooLong", { max: CONTACT_MESSAGE_MAX }))),
    contact: text.transform((s, ctx) => {
      const value = s.trim();
      const contact = value.includes("@") ? z.email().max(254).safeParse(value.toLowerCase()).data : normalizePhone(value);
      if (contact) return contact;
      ctx.addIssue({ code: "custom", message: t(value ? "contactInvalid" : "required") });
      return z.NEVER;
    }),
  });
}
