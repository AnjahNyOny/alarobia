"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { MAX_ORDER_CENTS } from "@/lib/constants";
import { db } from "@/lib/db";
import { endOfMadagascarDay } from "@/lib/shipping";
import { requireAdmin } from "@/lib/auth";
import { mettreALaCorbeille, type ActionResult } from "@/lib/corbeille";
import { parseAmountToCents } from "@/lib/format";
import { invalid, type FormState } from "@/lib/form";
import { valeurPromo } from "@/lib/promo";

const amount = (msg: string) =>
  z.string().transform((v) => parseAmountToCents(v || "0")).refine((n) => Number.isInteger(n) && n >= 0 && n <= MAX_ORDER_CENTS, msg);

type ErrorT = Awaited<ReturnType<typeof getTranslations<"admin.errors">>>;

function promoSchema(t: ErrorT) {
  return z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/, t("promoCodeFormat")),
    type: z.enum(["PERCENT", "FIXED"]),
    value: z.string().trim().min(1, t("promoValueRequired")),
    minSubtotal: amount(t("amountInvalid")),
    maxUses: z.string().trim().optional(),
    expiresAt: z.string().trim().optional(),
  });
}

export async function createPromo(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const parsed = promoSchema(t).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  const d = parsed.data;
  const value = valeurPromo(d.type, d.value);
  if (value === null) return { fieldErrors: { value: d.type === "PERCENT" ? t("promoPercentInvalid") : t("amountInvalid") } };
  const maxUses = d.maxUses ? Number(d.maxUses) : null;
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 1_000_000)) return { fieldErrors: { maxUses: t("promoMaxUsesInvalid") } };
  // Fin du jour à Antananarivo, pas à l'heure du serveur (UTC en production) : sinon le code resterait valable 3 h de trop.
  const expiresAt = d.expiresAt ? endOfMadagascarDay(d.expiresAt) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return { fieldErrors: { expiresAt: t("dateInvalid") } };
  if (await db.promoCode.findUnique({ where: { code: d.code } })) return { fieldErrors: { code: t("promoCodeTaken") } };

  await db.promoCode.create({ data: { code: d.code, type: d.type, value, minSubtotalCents: d.minSubtotal, maxUses, expiresAt } });
  revalidatePath("/admin/promotions");
  return { ok: true, message: tn("promoCreated", { code: d.code }) };
}

export async function togglePromo(id: string, active: boolean) {
  await requireAdmin();
  // `updateMany` : un code supprimé dans un autre onglet n'est pas une panne, la page se met à jour.
  await db.promoCode.updateMany({ where: { id }, data: { active: active === true } });
  revalidatePath("/admin/promotions");
}

export async function deletePromo(id: string): Promise<ActionResult> {
  await requireAdmin();
  const tn = await getTranslations("admin.notices");
  const ligne = await db.promoCode.findUnique({ where: { id } });
  // Déjà supprimé dans un autre onglet : le résultat voulu est là.
  if (ligne) await db.promoCode.deleteMany({ where: { id } });
  revalidatePath("/admin/promotions");
  return { ok: true, message: tn("promoDeleted"), jeton: ligne ? await mettreALaCorbeille("code", ligne) : undefined };
}
