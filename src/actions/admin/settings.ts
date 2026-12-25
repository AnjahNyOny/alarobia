"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseAmountToCents } from "@/lib/format";
import { invalid, type FormState } from "@/lib/form";
import { checkMerchantNumber, OPERATOR_NAME } from "@/lib/payment";

const amount = (msg: string) =>
  z.string().transform((v) => parseAmountToCents(v || "0")).refine((n) => Number.isInteger(n) && n >= 0, msg);

type ErrorT = Awaited<ReturnType<typeof getTranslations<"admin.errors">>>;

function settingsSchema(t: ErrorT) {
  return z.object({
    storeName: z.string().trim().min(1, t("nameRequired")).max(40, t("tooLong", { max: 40 })),
    contactEmail: z.string().trim().toLowerCase().pipe(z.email(t("emailInvalid"))),
    currency: z.enum(["EUR", "USD", "CHF", "CAD", "MGA"]),
    announcement: z.string().trim().max(120, t("tooLong", { max: 120 })).default(""),
    announcementEn: z.string().trim().max(120, t("tooLong", { max: 120 })).default(""),
    announcementMg: z.string().trim().max(120, t("tooLong", { max: 120 })).default(""),
    freeShippingThreshold: amount(t("amountInvalid")),
    mvolaNumber: z.string().default(""),
    orangeMoneyNumber: z.string().default(""),
    airtelMoneyNumber: z.string().default(""),
    mobileMoneyName: z.string().trim().max(60, t("tooLong", { max: 60 })).default(""),
  });
}

const NUMBER_FIELDS = [
  ["MVOLA", "mvolaNumber"],
  ["ORANGE_MONEY", "orangeMoneyNumber"],
  ["AIRTEL_MONEY", "airtelMoneyNumber"],
] as const;

export async function saveSettings(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const parsed = settingsSchema(t).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  const { freeShippingThreshold, ...rest } = parsed.data;
  const data = { ...rest, freeShippingThresholdCents: freeShippingThreshold };

  // Un numéro du mauvais réseau ferait envoyer l'argent du client à quelqu'un d'autre : on le refuse ici.
  const fieldErrors: Record<string, string> = {};
  for (const [method, field] of NUMBER_FIELDS) {
    const checked = checkMerchantNumber(method, data[field]);
    if (checked.ok) data[field] = checked.value;
    else fieldErrors[field] = checked.reason === "invalid" ? t("numberInvalid") : t("numberWrongNetwork", { operator: OPERATOR_NAME[method], prefixes: t(`prefixes.${method}`) });
  }
  if (Object.keys(fieldErrors).length > 0) return { error: t("formInvalid"), fieldErrors };
  await db.storeSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/", "layout");
  return { ok: true, message: tn("settingsSaved") };
}
