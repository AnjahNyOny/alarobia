"use server";

import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { defaultLocale, isLocale } from "@/i18n/routing";
import { invalid, type FormState } from "@/lib/form";
import { contactMail } from "@/lib/mail/contact-mail";
import { customerReplyTo, vendorAddress } from "@/lib/mail/order-mails";
import { sendMail } from "@/lib/mail/transport";
import { translateMail } from "@/lib/mail/translate";
import { clientIp, createRateLimiter, withRateLimit } from "@/lib/rate-limit";
import { contactSchema } from "@/lib/schemas";
import { getSettings } from "@/lib/settings";

// Cinq messages envoyés par adresse et par heure.
const messagesByIp = createRateLimiter({ limit: 5, windowMs: 60 * 60_000 });

/**
 * « Écrivez-nous » (page d'aide). Le message n'est gardé nulle part ailleurs que dans l'e-mail : on attend donc la réponse
 * de `sendMail`, et un échec se dit, avec l'adresse à laquelle écrire directement.
 */
export async function sendContact(_: FormState, formData: FormData): Promise<FormState> {
  const [t, n, locale, { contactEmail }] = await Promise.all([getTranslations("errors"), getTranslations("notices"), getLocale(), getSettings()]);
  const notSent = { error: t("contactNotSent", { email: contactEmail }) };
  // Champ piège, invisible : seul un robot le remplit. Même réponse qu'un envoi raté, au cas où ce serait une personne.
  if (formData.get("website")) return notSent;
  const parsed = contactSchema(t).safeParse({ message: formData.get("message") ?? undefined, contact: formData.get("contact") ?? undefined });
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  // Tant que les réglages gardent l'adresse d'exemple, qui n'existe pas, le message va au compte d'envoi.
  const to = customerReplyTo(contactEmail) ?? vendorAddress(process.env.SMTP_USER);
  const mail = contactMail({ ...parsed.data, locale: isLocale(locale) ? locale : defaultLocale }, { translate: translateMail, to, at: new Date() });
  const outcome = await withRateLimit([[messagesByIp, clientIp(await headers())]], () => sendMail(mail), (sent) => sent);
  if (outcome.limited) return { error: t("rateLimited", { minutes: outcome.minutes }) };
  return outcome.value ? { ok: true, message: n("contactSent") } : notSent;
}
