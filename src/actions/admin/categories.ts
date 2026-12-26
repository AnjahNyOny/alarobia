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

/** Adresse d'un nouveau rayon. Un rayon renommé garde la sienne : elle peut donc être prise par un autre nom. */
async function freeSlug(name: string) {
  const base = slugify(name) || "rayon";
  const taken = new Set((await db.category.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((c) => c.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export async function saveCategory(id: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, n] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const parsed = z
    .object({
      name: z.string().trim().min(2, t("nameRequired")).max(60, t("tooLong", { max: 60 })),
      description: text(t, 300),
      name_en: text(t, 60),
      description_en: text(t, 300),
      name_mg: text(t, 60),
      description_mg: text(t, 300),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t("formInvalid"), fieldErrors: toFieldErrors(parsed.error) };
  const { name, description } = parsed.data;
  const clash = await db.category.findFirst({ where: { name: { equals: name, mode: "insensitive" }, NOT: id ? { id } : undefined } });
  if (clash) return { error: t("formInvalid"), fieldErrors: { name: t("categoryTaken") } };

  const translations = TRANSLATED.map((locale) => {
    const row = { name: parsed.data[`name_${locale}`], description: parsed.data[`description_${locale}`] };
    return { locale, row, empty: row.name === "" && row.description === "" };
  });
  if (id) {
    if (!(await db.category.findUnique({ where: { id }, select: { id: true } }))) return { error: t("categoryNotFound") };
    await db.$transaction([
      // L'adresse du rayon (`slug`) ne suit pas le nom : les liens déjà partagés doivent continuer de marcher.
      db.category.update({ where: { id }, data: { name, description } }),
      ...translations.map(({ locale, row, empty }) =>
        empty
          ? db.categoryTranslation.deleteMany({ where: { categoryId: id, locale } })
          : db.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: id, locale } }, create: { categoryId: id, locale, ...row }, update: row }),
      ),
    ]);
  } else {
    const [last, slug] = await Promise.all([db.category.aggregate({ _max: { position: true } }), freeSlug(name)]);
    await db.category.create({ data: { name, description, slug, position: (last._max.position ?? -1) + 1, translations: { create: translations.filter((tr) => !tr.empty).map(({ locale, row }) => ({ locale, ...row })) } } });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? n("categoryUpdated") : n("categoryCreated") };
}

/** Monte ou descend un rayon d'une place. Toute la liste est renumérotée : les positions restent 0, 1, 2… */
export async function moveCategory(id: string, direction: "up" | "down") {
  await requireAdmin();
  if (direction !== "up" && direction !== "down") return;
  await db.$transaction(async (tx) => {
    // Deux clics rapides : le second attend, puis lit l'ordre laissé par le premier.
    await tx.$executeRaw`LOCK TABLE "Category" IN SHARE ROW EXCLUSIVE MODE`;
    const rows = await tx.category.findMany({ orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true, position: true } });
    const from = rows.findIndex((r) => r.id === id);
    const to = from + (direction === "up" ? -1 : 1);
    if (from < 0 || to < 0 || to >= rows.length) return;
    [rows[from], rows[to]] = [rows[to], rows[from]];
    for (const [position, row] of rows.entries()) if (row.position !== position) await tx.category.update({ where: { id: row.id }, data: { position } });
  });
  revalidatePath("/", "layout");
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requireAdmin();
  const [t, n] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const count = await db.product.count({ where: { categoryId: id } });
  if (count > 0) return { error: t("categoryInUse", { count }) };
  const rayon = await db.category.findUnique({ where: { id }, include: { translations: true } });
  const { count: deleted } = await db.category.deleteMany({ where: { id, products: { none: {} } } });
  // Un produit rangé ici depuis le comptage.
  if (rayon && !deleted) return { error: t("categoryInUse", { count: 1 }) };
  revalidatePath("/", "layout");
  return { ok: true, message: n("categoryDeleted"), jeton: rayon ? await mettreALaCorbeille("rayon", rayon) : undefined };
}
