import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Connexion } from "@/components/account/connexion";
import { RegisterForm } from "@/components/store/auth-forms";
import { redirectTo } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("registerTitle"), robots: { index: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getUser()) return redirectTo(safeNext(next));
  return (
    <Connexion page="register" next={next}>
      <RegisterForm next={next} />
    </Connexion>
  );
}
