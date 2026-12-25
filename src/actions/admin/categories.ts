"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { mettreALaCorbeille, type ActionResult } from "@/lib/corbeille";
import { db } from "@/lib/db";
import { toFieldErrors, type FormState } from "@/lib/form";
import { slugify } from "@/lib/format";

type T = Awaited<ReturnType<typeof getTranslations<"admin.errors">>>;

const TRANSLATED = ["en", "mg"] as const;

/** Texte facultatif borné : vide accepté, jamais de minimum. */
const text = (t: T, max: number) => z.string().trim().max(max, t("tooLong", { max })).default("");

export async function saveCategory(id: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, n] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const parsed = z
    .object({
      name: z.string().trim().min(2, t("nameRequired")).max(60, t("tooLong", { max: 60 })),
      description: text(t, 300),
      position: z.coerce.number(t("positionInvalid")).int(t("positionInvalid")).min(0, t("positionInvalid")).default(0),
      name_en: text(t, 60),
      description_en: text(t, 300),
      name_mg: text(t, 60),
      description_mg: text(t, 300),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t("formInvalid"), fieldErrors: toFieldErrors(parsed.error) };
  const { name, description, position } = parsed.data;
  const slug = slugify(name);
  const clash = await db.category.findFirst({ where: { slug, NOT: id ? { id } : undefined } });
  if (clash) return { error: t("formInvalid"), fieldErrors: { name: t("categoryTaken") } };

  const translations = TRANSLATED.map((locale) => {
    const row = { name: parsed.data[`name_${locale}`], description: parsed.data[`description_${locale}`] };
    return { locale, row, empty: row.name === "" && row.description === "" };
  });
  const data = { name, description, position, slug };
  if (id) {
    await db.$transaction([
      db.category.update({ where: { id }, data }),
      ...translations.map(({ locale, row, empty }) =>
        empty
          ? db.categoryTranslation.deleteMany({ where: { categoryId: id, locale } })
          : db.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: id, locale } }, create: { categoryId: id, locale, ...row }, update: row }),
      ),
    ]);
  } else {
    await db.category.create({ data: { ...data, translations: { create: translations.filter((tr) => !tr.empty).map(({ locale, row }) => ({ locale, ...row })) } } });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? n("categoryUpdated") : n("categoryCreated") };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requireAdmin();
  const [t, n] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const count = await db.product.count({ where: { categoryId: id } });
  if (count > 0) return { error: t("categoryInUse", { count }) };
  const rayon = await db.category.findUnique({ where: { id }, include: { translations: true } });
  await db.category.deleteMany({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: n("categoryDeleted"), jeton: rayon ? await mettreALaCorbeille("rayon", rayon) : undefined };
}
