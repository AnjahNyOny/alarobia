import { defaultLocale, type Locale } from "@/i18n/routing";
import { formatDateTime } from "../format";
import { renderMail } from "./layout";
import type { MailMessage } from "./transport";
import type { MailT } from "./translate";

export type ContactMessage = { message: string; /** E-mail ou téléphone, déjà validé (`contactSchema`). */ contact: string; locale: Locale };

/**
 * Message du formulaire « Écrivez-nous » (page d'aide), pour le vendeur : en français, avec la langue du client. Fonction
 * pure. L'objet ne reprend rien de ce que le client a écrit : `sendMail` le journalise. La date évite que la messagerie
 * range tous les messages dans une seule conversation.
 */
export function contactMail({ message, contact, locale }: ContactMessage, { translate, to, at }: { translate: (locale: Locale) => MailT; to: string; at: Date }): MailMessage {
  const t = translate(defaultLocale);
  const replyTo = contact.includes("@") ? contact : undefined;
  return {
    to,
    subject: t("mail.contact.subject", { date: formatDateTime(at) }),
    ...(replyTo && { replyTo }),
    ...renderMail(defaultLocale, {
      title: t("mail.contact.title"),
      paragraphs: [message, `${t("mail.contact.from", { contact })}\n${t("mail.contact.language", { language: t(`mail.contact.languages.${locale}`) })}`],
      footer: t(replyTo ? "mail.contact.footerEmail" : "mail.contact.footerPhone"),
    }),
  };
}
