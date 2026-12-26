"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { visibleProductWhere } from "@/lib/catalog";
import { db } from "@/lib/db";
import { invalid, type FormState } from "@/lib/form";
import { wednesdaySchema } from "@/lib/schemas";

const failedWith = (error: unknown, code: string) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export async function saveWednesday(id: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const t = await getTranslations("admin");
  const parsed = wednesdaySchema(t as (key: string) => string).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, t("errors.formInvalid"));
  const data = parsed.data;
  const product = await db.product.findFirst({ where: { AND: [visibleProductWhere(), { id: data.productId }] }, select: { id: true } });
  if (!product) return { fieldErrors: { productId: t("wednesday.errors.productRequired") } };
  try {
    if (id) await db.wednesdayPick.update({ where: { id }, data });
    else await db.wednesdayPick.create({ data });
  } catch (error) {
    // Un seul choix par mercredi : c'est la base qui le garantit (`date` unique).
    if (failedWith(error, "P2002")) return { fieldErrors: { date: t("wednesday.errors.dateTaken") } };
    if (failedWith(error, "P2025")) return { error: t("wednesday.errors.notFound") };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? t("wednesday.updated") : t("wednesday.created") };
}

export async function deleteWednesday(id: string): Promise<FormState> {
  await requireAdmin();
  const t = await getTranslations("admin.wednesday");
  const { count } = await db.wednesdayPick.deleteMany({ where: { id } });
  if (count === 0) return { error: t("errors.notFound") };
  revalidatePath("/", "layout");
  return { ok: true, message: t("deleted") };
}
