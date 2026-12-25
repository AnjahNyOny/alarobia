import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MotDePasse } from "@/components/account/connexion";
import { ResetForm } from "@/components/account/password-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("newPassword"), robots: { index: false } };
}

/** Page du lien reçu par e-mail. L'ouvrir ne change rien ; le jeton, derrière le #, n'est lu que dans le navigateur. */
export default async function Page() {
  const [t, e] = await Promise.all([getTranslations("auth"), getTranslations("errors")]);
  return (
    <MotDePasse titre={t("resetTitle")}>
      <noscript>
        <p className="font-medium">{e("resetNoScript")}</p>
      </noscript>
      <ResetForm invalid={e("resetLinkInvalid")} />
    </MotDePasse>
  );
}
