import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MotDePasse } from "@/components/account/connexion";
import { ForgotForm } from "@/components/account/password-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("forgot"), robots: { index: false } };
}

export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <MotDePasse titre={t("forgot")}>
      <ForgotForm />
    </MotDePasse>
  );
}
