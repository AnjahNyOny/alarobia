import { useTranslations } from "next-intl";
import { Logo } from "@/components/logo";
import { Link } from "@/i18n/navigation";
import { madagascarTime } from "@/lib/shipping";
import type { ShellData } from "./header";
import { LanguageSwitcher } from "./language-switcher";
import { LienWhatsapp } from "./lien-whatsapp";
import { NewsletterForm } from "./newsletter-form";

const link = "flex min-h-11 w-fit items-center underline-offset-4 hover:underline lg:min-h-10";

export function Footer({ settings, user }: Pick<ShellData, "settings" | "user">) {
  // useTranslations (synchrone) : ce composant ne doit pas devenir asynchrone, voir CLAUDE.md.
  const t = useTranslations("footer");
  const columns = [
    {
      key: "shop",
      title: t("shop"),
      links: [
        { href: "/products", label: t("customize") },
        { href: "/gifts", label: t("gift") },
        { href: "/wednesday", label: t("wednesday") },
      ],
    },
    {
      key: "order",
      title: t("order"),
      links: [
        { href: "/cart", label: t("cart") },
        { href: "/order", label: t("track") },
        { href: user ? "/account" : "/login", label: t("account") },
        { href: "/help", label: t("help") },
      ],
    },
    {
      key: "company",
      title: t("company"),
      links: [
        { href: "/about", label: t("about") },
        { href: "/legal", label: t("legal") },
      ],
    },
  ];
  return (
    // `pied` : la marge disparaît quand la page finit par une section de couleur (globals.css, data-entete).
    <footer className="pied mt-20 bg-primary text-primary-foreground md:mt-28">
      <div className="mx-auto grid w-full max-w-[1440px] gap-11 px-4 pt-11 pb-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-15 lg:px-10 lg:pt-16 lg:pb-12">
        <div className="flex flex-col gap-8">
          <Logo variant="couleur-fond-sombre" name={settings.storeName} className="h-auto w-73.5 max-w-full lg:w-131" />
          <div className="max-w-md">
            <p className="mb-4 text-[0.9375rem] leading-relaxed">{t("newsletterText")}</p>
            <NewsletterForm />
          </div>
        </div>
        <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-[repeat(3,auto)] lg:gap-16">
          {columns.map((col) => (
            <nav key={col.key} aria-label={col.title}>
              <p className="mb-1.5 text-[1.0625rem] font-bold">{col.title}</p>
              <ul>
                {col.key === "company" && settings.whatsappNumber && (
                  <li>
                    <LienWhatsapp numero={settings.whatsappNumber} className={link}>
                      WhatsApp
                    </LienWhatsapp>
                  </li>
                )}
                {col.key === "company" && (
                  <li>
                    <a href={`mailto:${settings.contactEmail}`} className={link}>
                      {t("contact")}
                    </a>
                  </li>
                )}
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} prefetch={false} className={link}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
              {col.key === "company" && <LanguageSwitcher underlined linkClassName="flex min-h-11 items-center text-base" />}
            </nav>
          ))}
        </div>
        <p className="text-sm lg:col-span-2">{t("rights", { year: madagascarTime().getFullYear(), name: settings.storeName })}</p>
      </div>
    </footer>
  );
}
