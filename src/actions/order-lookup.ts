"use server";

import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { redirectTo } from "@/i18n/server";
import { normalizePhone } from "@/lib/address";
import { getUser } from "@/lib/auth";
import { memeTelephone } from "@/lib/commande";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { normaliserNumero } from "@/lib/order-number";
import { clientIp, createRateLimiter, withRateLimit } from "@/lib/rate-limit";

// Seuls les échecs comptent. Par adresse : assez pour des clients qui partagent celle de leur opérateur. Par numéro : contre
// l'essai de téléphones en série sur une même commande.
const failuresByIp = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });
const failuresByNumber = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

/** Retrouve une commande par son numéro et le téléphone de la personne qui l'a passée. La réponse ne dit pas si le numéro existe. */
export async function findOrder(_: FormState, formData: FormData): Promise<FormState> {
  const t = await getTranslations("errors");
  const number = normaliserNumero(String(formData.get("number") ?? ""));
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!number || !phone) return { error: t("formInvalid"), fieldErrors: { ...(!number && { number: t("orderNumberInvalid") }), ...(!phone && { phone: t("phoneInvalid") }) } };

  const outcome = await withRateLimit(
    [
      [failuresByIp, clientIp(await headers())],
      [failuresByNumber, number],
    ],
    async () => {
      const order = await db.order.findUnique({ where: { number }, select: { id: true, userId: true, gift: true, senderPhone: true, phone: true } });
      return order && memeTelephone(order, phone) ? order : null;
    },
    (order) => order === null,
  );
  if (outcome.limited) return { error: t("rateLimited", { minutes: outcome.minutes }) };
  const order = outcome.value;
  if (!order) return { error: t("orderNotFound") };

  const user = await getUser();
  if (!order.userId || order.userId === user?.id || user?.role === "ADMIN") return redirectTo(`/order/${order.id}`);
  // Un visiteur déjà connecté à un autre compte traverserait /login sans rien voir, jusqu'à une page introuvable.
  return user ? { error: t("orderOtherAccount") } : redirectTo(`/login?next=${encodeURIComponent(`/order/${order.id}`)}`);
}
