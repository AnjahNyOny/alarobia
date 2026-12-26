"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { localeNames, locales } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/**
 * Liens vers la même page dans chaque langue, chacune écrite dans sa langue. `underlined` souligne les autres langues et
 * met la courante en gras (menu et pied de page) ; sinon c'est la courante qui est soulignée (back-office).
 * `court` : FR, EN, MG, le nom entier restant lu par les lecteurs d'écran.
 * `listClassName` et `linkClassName` complètent la liste et les liens (le back-office agrandit les zones cliquables).
 */
export function LanguageSwitcher({ underlined = false, court = false, className, listClassName, linkClassName }: { underlined?: boolean; court?: boolean; className?: string; listClassName?: string; linkClassName?: string }) {
  const t = useTranslations("common");
  const current = useLocale();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const href = query ? `${pathname}?${query}` : pathname;
  return (
    <nav aria-label={t("language")} className={className}>
      <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1", listClassName)}>
        {locales.map((locale) => (
          <li key={locale}>
            <Link
              href={href}
              locale={locale}
              hrefLang={locale}
              lang={locale}
              aria-label={court ? localeNames[locale] : undefined}
              aria-current={locale === current ? "true" : undefined}
              className={cn(
                "rounded-md text-sm transition-colors",
                underlined
                  ? locale === current ? "font-bold" : "underline underline-offset-4 hover:decoration-2"
                  : locale === current ? "font-medium underline underline-offset-4" : "opacity-70 hover:opacity-100",
                linkClassName
              )}
            >
              {court ? locale.toUpperCase() : localeNames[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
