"use server";

import bcrypt from "bcryptjs";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { defaultLocale, isLocale } from "@/i18n/routing";
import { redirectTo } from "@/i18n/server";
import { db } from "@/lib/db";
import { invalid, type FormState } from "@/lib/form";
import { notifyPasswordReset } from "@/lib/mail/notify";
import { verifyResetToken } from "@/lib/password-reset";
import { clientIp, createRateLimiter, withRateLimit } from "@/lib/rate-limit";
import { makeSchemas } from "@/lib/schemas";

// Demandes de lien : toutes comptent, compte ou non. Trois par e-mail et vingt par adresse IP, par heure.
const requestsByEmail = createRateLimiter({ limit: 3, windowMs: 60 * 60_000 });
const requestsByIp = createRateLimiter({ limit: 20, windowMs: 60 * 60_000 });
// Jetons refusés : vingt par adresse IP et par quart d'heure.
const refusedTokensByIp = createRateLimiter({ limit: 20, windowMs: 15 * 60_000 });

/** Demande d'un lien. Le compte n'est cherché qu'après la réponse : elle est la même, au même rythme, s'il n'existe pas. */
export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const [t, n, locale] = await Promise.all([getTranslations("errors"), getTranslations("notices"), getLocale()]);
  const parsed = z.object({ email: makeSchemas(t).email }).safeParse({ email: formData.get("email") ?? "" });
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  const { email } = parsed.data;
  const outcome = await withRateLimit([[requestsByEmail, email], [requestsByIp, clientIp(await headers())]], async () => {
    after(() => notifyPasswordReset(db, email, isLocale(locale) ? locale : defaultLocale));
  }, () => true);
  if (outcome.limited) return { error: t("rateLimited", { minutes: outcome.minutes }) };
  return { ok: true, message: n("passwordLinkSent") };
}

/** `expired` : le lien ne vaut plus rien, la page propose d'en demander un autre au lieu du champ. */
export type ResetState = FormState & { expired?: boolean };

/**
 * Nouveau mot de passe. Pas de connexion automatique : la page de connexion annonce le changement. Les sessions déjà
 * ouvertes restent valables (jetons de 30 jours, sans révocation).
 */
export async function resetPassword(_: ResetState, formData: FormData): Promise<ResetState> {
  const t = await getTranslations("errors");
  const parsed = z.object({ password: makeSchemas(t).password }).safeParse({ password: formData.get("password") ?? "" });
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  const outcome = await withRateLimit(
    [[refusedTokensByIp, clientIp(await headers())]],
    async () => {
      const user = await verifyResetToken(String(formData.get("token") ?? ""), (id) => db.user.findUnique({ where: { id }, select: { id: true, passwordHash: true } }));
      if (!user) return false;
      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      // Sous condition de l'ancien : de deux envois simultanés du même lien, un seul change le mot de passe.
      const { count } = await db.user.updateMany({ where: user, data: { passwordHash } });
      return count === 1;
    },
    (changed) => !changed,
  );
  if (outcome.limited) return { error: t("rateLimited", { minutes: outcome.minutes }) };
  if (!outcome.value) return { error: t("resetLinkInvalid"), expired: true };
  return redirectTo("/login?reset=1");
}
