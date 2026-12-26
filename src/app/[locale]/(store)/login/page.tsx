import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Connexion } from "@/components/account/connexion";
import { FormAlert } from "@/components/form";
import { LoginForm } from "@/components/store/auth-forms";
import { redirectTo } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("loginTitle"), robots: { index: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  // Mot de passe changé à l'instant : l'annoncer même si une session est déjà ouverte dans ce navigateur.
  const changed = reset === "1";
  if (!changed && (await getUser())) return redirectTo(safeNext(next));
  return (
    <Connexion page="login" next={next}>
      {changed && <FormAlert state={{ ok: true, message: (await getTranslations("notices"))("passwordReset") }} />}
      <LoginForm next={next} />
    </Connexion>
  );
}
