import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("legal")]);
  return { title: t("title"), alternates: pageAlternates(siteBase(), locale, "/legal") };
}

export default async function LegalPage() {
  const [s, t] = await Promise.all([getSettings(), getTranslations("legal")]);
  const sections = [
    [t("s1"), [t("s1text", { name: s.storeName, email: s.contactEmail }), s.whatsappNumber && t("s1whatsapp", { number: s.whatsappNumber })].filter(Boolean).join(" ")],
    [t("s2"), t("s2text")],
    [t("s3"), t("s3text")],
    [t("photos"), t("photosText")],
    [t("s4"), t("s4text", { email: s.contactEmail })],
    [t("s5"), t("s5text")],
  ];
  return (
    <div className="@container mx-auto w-full max-w-[1440px]">
      <div className="px-4 pt-5 sm:px-6 lg:px-10 lg:pt-9">
        <h1 className="display max-w-[15ch] text-[clamp(2.5rem,12.8cqw,5rem)] break-words lg:text-[6.95cqw]">{t("title")}</h1>
        <div className="mt-12 lg:mt-17">
          {sections.map(([title, text]) => (
            <section key={title} className="grid grid-cols-[minmax(0,1fr)] gap-2 py-4.5 lg:grid-cols-2 lg:gap-20 lg:py-6.5">
              <h2 className="text-[1.5625rem] leading-[1.1] font-extrabold tracking-[-0.03em] lg:text-[2.125rem]">{title}</h2>
              <p className="max-w-150 text-lg break-words">{text}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
