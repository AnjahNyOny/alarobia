"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/address";
import { requireAdmin } from "@/lib/auth";
import { invalid, type FormState } from "@/lib/form";
import { checkMerchantNumber, OPERATOR_NAME } from "@/lib/payment";

type ErrorT = Awaited<ReturnType<typeof getTranslations<"admin.errors">>>;

function settingsSchema(t: ErrorT) {
  return z.object({
    storeName: z.string().trim().min(1, t("nameRequired")).max(40, t("tooLong", { max: 40 })),
    contactEmail: z.string().trim().toLowerCase().pipe(z.email(t("emailInvalid"))),
    whatsappNumber: z.string().trim().default(""),
    currency: z.enum(["EUR", "USD", "CHF", "CAD", "MGA"]),
    announcement: z.string().trim().max(120, t("tooLong", { max: 120 })).default(""),
    announcementEn: z.string().trim().max(120, t("tooLong", { max: 120 })).default(""),
    announcementMg: z.string().trim().max(120, t("tooLong", { max: 120 })).default(""),
    mvolaNumber: z.string().default(""),
    orangeMoneyNumber: z.string().default(""),
    airtelMoneyNumber: z.string().default(""),
    mobileMoneyName: z.string().trim().max(60, t("tooLong", { max: 60 })).default(""),
  });
}

const NUMBER_FIELDS = [
  ["MVOLA", "mvolaNumber", "mvolaOpen"],
  ["ORANGE_MONEY", "orangeMoneyNumber", "orangeMoneyOpen"],
  ["AIRTEL_MONEY", "airtelMoneyNumber", "airtelMoneyOpen"],
] as const;

export async function saveSettings(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const parsed = settingsSchema(t).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  const on = (name: string) => formData.get(name) === "on";
  const data = { ...parsed.data, mvolaOpen: on("mvolaOpen"), orangeMoneyOpen: on("orangeMoneyOpen"), airtelMoneyOpen: on("airtelMoneyOpen"), codOpen: on("codOpen") };

  const fieldErrors: Record<string, string> = {};
  if (data.whatsappNumber) {
    const whatsapp = normalizePhone(data.whatsappNumber);
    if (whatsapp) data.whatsappNumber = whatsapp;
    else fieldErrors.whatsappNumber = t("numberInvalid");
  }
  for (const [method, field, open] of NUMBER_FIELDS) {
    // Un numéro du mauvais réseau ferait envoyer l'argent du client à quelqu'un d'autre : refusé, même éteint.
    const checked = checkMerchantNumber(method, data[field]);
    if (!checked.ok) fieldErrors[field] = checked.reason === "invalid" ? t("numberInvalid") : t("numberWrongNetwork", { operator: OPERATOR_NAME[method], prefixes: t(`prefixes.${method}`) });
    else if (data[open] && !checked.value) fieldErrors[field] = t("numberMissing", { operator: OPERATOR_NAME[method] });
    else data[field] = checked.value;
  }
  if (!data.codOpen && NUMBER_FIELDS.every(([, , open]) => !data[open])) fieldErrors.codOpen = t("noPayment");
  if (Object.keys(fieldErrors).length > 0) return { error: t("formInvalid"), fieldErrors };
  await db.storeSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/", "layout");
  return { ok: true, message: tn("settingsSaved") };
}
