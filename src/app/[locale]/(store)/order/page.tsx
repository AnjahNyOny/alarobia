import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Chercher } from "@/components/suivi/chercher";
import { Link } from "@/i18n/navigation";
import { getUser } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("order");
  return { title: t("metaFind"), robots: { index: false } };
}

const vers = (href: string) =>
  function Lien(chunks: ReactNode) {
    return (
      <Link href={href} className="font-[650] whitespace-nowrap underline underline-offset-4 hover:decoration-2">
        {chunks}
      </Link>
    );
  };

/** Retrouver sa commande sans compte ni e-mail. */
export default async function FindOrderPage() {
  const [t, user] = await Promise.all([getTranslations("order.find"), getUser()]);
  return (
    <section data-entete="vert" className="relative -mt-16 overflow-hidden bg-vert text-white [--ring:#ffffff] lg:-mt-21">
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6.5 px-4 pt-21 pb-11 sm:px-6 lg:min-h-190 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:gap-15 lg:px-10 lg:pt-37.5 lg:pb-20">
          <h1 className="display text-[clamp(2.75rem,15.9cqw,6rem)] break-words lg:text-[9.45cqw]">{t("title")}</h1>
          <div className="flex w-full max-w-130 flex-col gap-4.5">
            <Chercher textes={{ number: t("number"), phone: t("phone"), submit: t("submit") }} />
            <p className="text-[1.0625rem] leading-relaxed">
              {user ? t.rich("helpAccount", { ecrire: vers("/help#ecrire"), compte: vers("/account#commandes") }) : t.rich("help", { ecrire: vers("/help#ecrire"), compte: vers("/login") })}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
