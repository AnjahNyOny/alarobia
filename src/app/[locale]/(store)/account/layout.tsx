import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { creationsDe } from "@/components/account/donnees";
import { AccountNav } from "@/components/store/account-nav";
import { PageHaut } from "@/components/store/page-haut";
import { requireUser } from "@/lib/auth";
import { corpsSalut, prenomDe } from "@/lib/compte";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const [user, t] = await Promise.all([requireUser(), getTranslations("account")]);
  const creations = await creationsDe(user.id);
  const salut = t("hello", { name: prenomDe(user.name) });
  const corps = corpsSalut(salut);
  return (
    <>
      <div className="contents" style={{ "--salut-tel": `clamp(2rem,${corps.telephone}cqw,6rem)`, "--salut": `${corps.ordinateur}cqw` } as React.CSSProperties}>
        <PageHaut fond="lilas" titre={salut} taille="text-(length:--salut-tel) lg:text-(length:--salut)">
          <AccountNav creations={creations.length > 0} />
        </PageHaut>
      </div>
      {children}
    </>
  );
}
