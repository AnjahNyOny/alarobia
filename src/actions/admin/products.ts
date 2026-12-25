"use server";

import { redirectTo } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PRODUCT_STATUSES } from "@/lib/constants";
import { MAX_TEXT, parseCustomSettings } from "@/lib/customization";
import { formatPrice, parseAmountToCents, slugify } from "@/lib/format";
import { toFieldErrors, type FormState } from "@/lib/form";
import { MAX_ORDER_CENTS } from "@/lib/pricing";
import { parsePrintAreas, type PrintAreaRow } from "@/lib/print-areas";
import { getSettings } from "@/lib/settings";
import { MAX_MAKING_DAYS, MAX_THREAD_AREA_CM2, MAX_THREAD_COLORS, parseTechniques, TECHNIQUE_INPUTS, type TechniqueInput } from "@/lib/techniques";
import { MAX_SIZES, MAX_VARIANT_LABEL, parseVariants, planVariants } from "@/lib/variants";

type T = Awaited<ReturnType<typeof getTranslations<"admin.errors">>>;

const TRANSLATED = ["en", "mg"] as const;

/** Texte facultatif borné (accroche, caractéristiques, traductions) : vide accepté, jamais de minimum. */
const text = (t: T, max: number) => z.string().trim().max(max, t("tooLong", { max })).default("");

function productSchema(t: T) {
  const translations = Object.fromEntries(
    TRANSLATED.flatMap((l) => [
      [`name_${l}`, text(t, 120)],
      [`tagline_${l}`, text(t, 140)],
      [`description_${l}`, text(t, 5000)],
      [`details_${l}`, text(t, 3000)],
    ]),
  ) as Record<`${"name" | "tagline" | "description" | "details"}_${(typeof TRANSLATED)[number]}`, ReturnType<typeof text>>;
  return z.object({
    name: z.string().trim().min(2, t("nameRequired")).max(120, t("tooLong", { max: 120 })),
    slug: z.string().trim().max(140, t("tooLong", { max: 140 })).optional(),
    tagline: text(t, 140),
    description: z.string().trim().min(10, t("descriptionMin")).max(5000, t("tooLong", { max: 5000 })),
    details: text(t, 3000),
    price: z
      .string(t("priceInvalid"))
      .transform((v) => parseAmountToCents(v))
      .refine((n) => Number.isInteger(n) && n > 0 && n <= MAX_ORDER_CENTS, t("priceInvalid")),
    compareAt: z.string().trim().optional(),
    sku: z.string(t("skuRequired")).trim().min(1, t("skuRequired")).max(40, t("tooLong", { max: 40 })),
    stock: z.coerce.number(t("stockInvalid")).int(t("stockInvalid")).min(0, t("stockNegative")).default(0),
    status: z.enum(PRODUCT_STATUSES, t("statusInvalid")),
    categoryId: z.string(t("categoryRequired")).min(1, t("categoryRequired")),
    featured: z.string().optional(),
    images: z.string().default("[]"),
    ...translations,
  });
}

export async function saveProduct(id: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, { currency }, locale] = await Promise.all([getTranslations("admin.errors"), getSettings(), getLocale()]);
  const parsed = productSchema(t).safeParse(Object.fromEntries(formData));
  // Champs répétés (une valeur par case ou par taille) : getAll, Object.fromEntries n'en garderait qu'un.
  const one = (name: string) => String(formData.get(name) ?? "");
  const all = (name: string) => formData.getAll(name).map(String);
  const template = one("customTemplate");
  const price = parsed.success ? parsed.data.price : parseAmountToCents(one("price"));
  const [printed, withImage] = [formData.get("customPrint") === "on", formData.get("customImage") === "on"];
  const custom = parseCustomSettings(
    { template, colors: all("customColors"), textMax: one("customTextMax"), image: withImage, surcharge: one("customSurcharge"), imageSurcharge: one("customImageSurcharge") },
    price,
  );
  const inputs = Object.fromEntries(TECHNIQUE_INPUTS.map((name) => [name, one(name)])) as Record<TechniqueInput, string>;
  const techniques = parseTechniques(
    { template, print: printed, embroidery: formData.get("customEmbroidery") === "on", weaving: formData.get("customWeaving") === "on", ...inputs },
    price,
  );
  const [labels, colors, stocks] = [all("variantLabel"), all("variantColor"), all("variantStock")];
  const cells = parseVariants(labels.map((label, i) => ({ label, color: colors[i], stock: stocks[i] ?? "" })));
  const [widths, heights] = [all("areaWidth"), all("areaHeight")];
  const areas = parsePrintAreas(all("areaLabel").map((label, i) => ({ label, width: widths[i] ?? "", height: heights[i] ?? "" })));

  if (!parsed.success || !custom.ok || !techniques.ok || !cells.ok || !areas.ok) {
    const fieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
    const limits: Record<string, string | number> = { textMax: MAX_TEXT, days: MAX_MAKING_DAYS, threadArea: MAX_THREAD_AREA_CM2, threadColors: MAX_THREAD_COLORS };
    const customErrors = { ...(!custom.ok && custom.errors), ...(!techniques.ok && techniques.errors) };
    for (const [field, code] of Object.entries(customErrors)) fieldErrors[field] = t(`custom.${code}`, { max: limits[code] ?? formatPrice(MAX_ORDER_CENTS, currency, locale) });
    if (!cells.ok) {
      // Le nom d'une taille se corrige dans la liste des tailles, une quantité dans le tableau : `cellIndex` désigne la case.
      const place = cells.error === "stockInvalid" || cells.error === "stockNegative" ? "cells" : "sizes";
      fieldErrors[place] = t(`variants.${cells.error}`, { max: cells.error === "labelTooLong" ? MAX_VARIANT_LABEL : MAX_SIZES });
      if (cells.index !== undefined) fieldErrors.cellIndex = String(cells.index);
    }
    if (!areas.ok) {
      fieldErrors.areas = t(`areas.${areas.error}`);
      fieldErrors.areaLabel = areas.label;
    }
    return { error: t("formInvalid"), fieldErrors };
  }
  const d = parsed.data;

  let compareAtCents: number | null = null;
  if (d.compareAt) {
    compareAtCents = parseAmountToCents(d.compareAt);
    if (!Number.isInteger(compareAtCents) || compareAtCents <= d.price) return { error: t("formInvalid"), fieldErrors: { compareAt: t("compareAtInvalid") } };
  }

  let images: string[] = [];
  try {
    const raw = JSON.parse(d.images);
    if (Array.isArray(raw)) images = raw.filter((u) => typeof u === "string" && /^\/(uploads|products)\/[\w.-]+$/.test(u)).slice(0, 8);
  } catch {}

  const slug = slugify(d.slug || d.name);
  if (!slug) return { error: t("formInvalid"), fieldErrors: { slug: t("slugInvalid") } };
  const clash = await db.product.findFirst({
    where: { OR: [{ slug }, { sku: d.sku }], NOT: id ? { id } : undefined },
  });
  if (clash) return { error: t("formInvalid"), fieldErrors: clash.slug === slug ? { slug: t("slugTaken") } : { sku: t("skuTaken") } };

  const data = {
    name: d.name, slug, tagline: d.tagline, description: d.description, details: d.details,
    priceCents: d.price, compareAtCents, sku: d.sku, stock: cells.variants.length > 0 ? cells.totalStock : d.stock, status: d.status,
    categoryId: d.categoryId, featured: d.featured === "on",
    // Sans forme, seul `customTemplate` est écrit ; un réglage coupé n'écrit que son interrupteur. Le reste est gardé pour
    // une réactivation : `undefined` laisse la colonne comme elle est.
    ...custom.data,
    ...techniques.data,
    ...(template && {
      ...(all("customColors").length === 0 && { customColors: undefined }),
      ...(!printed && { customSurchargeCents: undefined }),
      ...(!withImage && { customImageSurchargeCents: undefined }),
    }),
  };
  // Surfaces des tailles encore présentes ; elles restent telles quelles quand l'objet se vend sans personnalisation.
  const sameLabel = (a: string, b: string) => a.toLocaleLowerCase("fr") === b.toLocaleLowerCase("fr");
  const sizes = cells.variants.length > 0 ? cells.variants.map((v) => v.label) : [""];
  const printAreas: PrintAreaRow[] | null = template ? areas.areas.filter((a) => sizes.some((s) => sameLabel(s, a.label))) : null;
  const imageRows = images.map((url, position) => ({ url, position }));
  // Une ligne par langue ; une langue dont les quatre champs sont vides n'a pas de ligne.
  const translations = TRANSLATED.map((locale) => ({
    locale,
    row: { name: d[`name_${locale}`], tagline: d[`tagline_${locale}`], description: d[`description_${locale}`], details: d[`details_${locale}`] },
  })).map(({ locale, row }) => ({ locale, row, empty: Object.values(row).every((v) => v === "") }));

  if (id) {
    await db.$transaction(async (tx) => {
      // `Product` d'abord, puis ses cases par identifiant : l'ordre des verrous de `src/lib/stock.ts`.
      await tx.product.update({ where: { id }, data });
      const existing = await tx.productVariant.findMany({ where: { productId: id }, select: { id: true, label: true, color: true } });
      const plan = planVariants(existing, cells.variants);
      if (plan.remove.length) await tx.productVariant.deleteMany({ where: { id: { in: plan.remove } } });
      for (const { id: variantId, ...cell } of plan.update) await tx.productVariant.update({ where: { id: variantId }, data: cell });
      if (plan.create.length) await tx.productVariant.createMany({ data: plan.create.map((cell) => ({ productId: id, ...cell })) });
      if (printAreas) {
        await tx.printArea.deleteMany({ where: { productId: id } });
        await tx.printArea.createMany({ data: printAreas.map((a) => ({ productId: id, ...a })) });
      }
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({ data: imageRows.map((image) => ({ productId: id, ...image })) });
      for (const { locale, row, empty } of translations) {
        if (empty) await tx.productTranslation.deleteMany({ where: { productId: id, locale } });
        else await tx.productTranslation.upsert({ where: { productId_locale: { productId: id, locale } }, create: { productId: id, locale, ...row }, update: row });
      }
    });
  } else {
    await db.product.create({
      data: {
        ...data,
        images: { create: imageRows },
        variants: { create: cells.variants },
        printAreas: { create: printAreas ?? [] },
        translations: { create: translations.filter((tr) => !tr.empty).map(({ locale, row }) => ({ locale, ...row })) },
      },
    });
  }
  revalidatePath("/", "layout");
  return redirectTo("/admin/products?ok=" + (id ? "updated" : "created"));
}

export async function deleteProduct(id: string): Promise<FormState> {
  await requireAdmin();
  const n = await getTranslations("admin.notices");
  // Un produit déjà commandé est archivé plutôt que supprimé, pour garder l'historique des ventes lisible.
  const sold = await db.orderItem.count({ where: { productId: id } });
  if (sold > 0) {
    await db.product.update({ where: { id }, data: { status: "ARCHIVED" } });
    revalidatePath("/", "layout");
    return { ok: true, message: n("productArchived") };
  }
  await db.product.delete({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: n("productDeleted") };
}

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

export async function deleteCategory(id: string): Promise<FormState> {
  await requireAdmin();
  const [t, n] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const count = await db.product.count({ where: { categoryId: id } });
  if (count > 0) return { error: t("categoryInUse", { count }) };
  await db.category.delete({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: n("categoryDeleted") };
}
