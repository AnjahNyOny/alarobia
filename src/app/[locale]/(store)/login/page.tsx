import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Connexion } from "@/components/account/connexion";
import { LoginForm } from "@/components/store/auth-forms";
import { redirectTo } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("loginTitle"), robots: { index: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getUser()) return redirectTo(safeNext(next));
  return (
    <Connexion page="login" next={next}>
      <LoginForm next={next} />
    </Connexion>
  );
}
