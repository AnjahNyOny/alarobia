import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Bande } from "@/components/admin/kit";
import { FormulaireReglages } from "@/components/admin/reglages";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("metaTitle") };
}

export default async function SettingsPage() {
  await requireAdmin();
  const [settings, t] = await Promise.all([getSettings(), getTranslations("admin.settings")]);
  return (
    <>
      <Bande fond="lilas" titre={t("title")} />
      <FormulaireReglages reglages={settings} />
    </>
  );
}
