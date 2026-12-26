import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProductForm } from "@/components/admin/product/product-form";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { requireAdmin } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.products");
  return { title: t("editMetaTitle") };
}

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [product, categories, { currency }] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { images: { orderBy: { position: "asc" } }, translations: true, variants: { orderBy: { position: "asc" } }, printAreas: true } }),
    db.category.findMany({ orderBy: { position: "asc" } }),
    getSettings(),
  ]);
  if (!product) notFound();
  return <ProductForm product={product} categories={categories} currency={currency} storeHref={product.status === "ACTIVE" ? `/products/${product.slug}` : undefined} />;
}
