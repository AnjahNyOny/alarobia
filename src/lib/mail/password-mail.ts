import type { Locale } from "@/i18n/routing";
import { renderMail, SHOP_NAME } from "./layout";
import type { MailMessage } from "./transport";
import type { MailT } from "./translate";

/**
 * Lien « Mot de passe oublié ? », dans la langue de la page où il a été demandé. Fonction pure. Le jeton est derrière un
 * # : le navigateur ne l'envoie ni au serveur en ouvrant la page, ni dans l'en-tête Referer.
 */
export function passwordMail(
  { email, token, locale }: { email: string; token: string; locale: Locale },
  { translate, base, replyTo }: { translate: (locale: Locale) => MailT; /** `siteBase()`, jamais l'en-tête Host. */ base: string; /** `customerReplyTo()`. */ replyTo: string | undefined },
): MailMessage {
  const t = translate(locale);
  return {
    to: email,
    subject: t("mail.password.subject", { shop: SHOP_NAME }),
    ...(replyTo && { replyTo }),
    ...renderMail(locale, {
      title: t("mail.password.title"),
      paragraphs: [t("mail.password.body", { email })],
      button: { label: t("mail.password.button"), url: `${base}/${locale}/password/reset#${token}` },
      footer: t("mail.password.ignore"),
    }),
  };
}
