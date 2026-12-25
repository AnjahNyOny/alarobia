import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProductForm } from "@/components/admin/product/product-form";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { requireAdmin } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.products");
  return { title: t("newTitle") };
}

export default async function NewProductPage() {
  await requireAdmin();
  const [categories, { currency }] = await Promise.all([db.category.findMany({ orderBy: { position: "asc" } }), getSettings()]);
  return <ProductForm categories={categories} currency={currency} />;
}
