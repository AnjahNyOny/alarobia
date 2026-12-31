import type { StoreSettings } from "@prisma/client";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Link } from "@/i18n/navigation";
import { getUser } from "@/lib/auth";
import { getCart, type Cart } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { CartButton, CartDrawer } from "./cart-drawer";
import { HeaderSearch } from "./header-search";
import { iconButton, UserIcon } from "./icons";
import { MobileNav } from "./mobile-nav";

export type ShellData = {
  settings: StoreSettings;
  user: Awaited<ReturnType<typeof getUser>>;
  cart: Cart;
  announcement: string;
};

/**
 * Données de l'en-tête et du pied de page, chargées en une fois par la mise en page.
 * Header et Footer restent synchrones (voir CLAUDE.md, « Erreurs d'hydratation »).
 */
export async function loadShell(): Promise<ShellData> {
  const [settings, user, cart, locale] = await Promise.all([
    getSettings(),
    getUser(),
    getCart(),
    getLocale(),
  ]);
  const announcement = (locale === "en" && settings.announcementEn) || (locale === "mg" && settings.announcementMg) || settings.announcement;
  return { settings, user, cart, announcement };
}

export function Header({ settings, user, cart, announcement }: ShellData) {
  // useTranslations (synchrone) : ce composant ne doit pas devenir asynchrone, voir CLAUDE.md.
  const t = useTranslations("nav");
  const links = [
    { href: "/products", label: t("customize") },
    { href: "/gifts", label: t("gift") },
    { href: "/wednesday", label: t("wednesday") },
    { href: "/help#livraison", label: t("delivery") },
  ];

  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        {t("skip")}
      </a>
      {(announcement || user?.role === "ADMIN") && (
        <div className="bandeau bg-highlight text-highlight-foreground">
          <div className="container-page flex min-h-8 items-center justify-center gap-4 py-1.5 text-[0.8125rem] font-medium max-sm:px-2 max-sm:text-xs">
            <p className="text-center">{announcement}</p>
            {user?.role === "ADMIN" && (
              <Link href="/admin" className="ml-auto hidden shrink-0 underline underline-offset-4 sm:block">
                {t("admin")}
              </Link>
            )}
          </div>
        </div>
      )}
      {/* `entete` : transparent et défilant avec la page quand elle porte data-entete="<couleur>" (globals.css). */}
      <header className="entete sticky top-0 z-40 bg-(--entete,var(--background))">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between pr-2.5 pl-4 sm:pl-6 lg:h-21 lg:px-10">
          <div className="flex items-center gap-11">
            <Link href="/" aria-label={t("home", { name: settings.storeName })} className="flex min-h-11 shrink-0 items-center">
              <Logo name={settings.storeName} loading="eager" className="logo h-9 lg:h-13.5" />
            </Link>
            <nav aria-label={t("main")} className="hidden lg:block">
              <ul className="flex gap-7">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="flex min-h-11 items-center font-[650] decoration-2 underline-offset-[6px] hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="flex shrink-0 items-center">
            <HeaderSearch />
            <Link href={user ? "/account" : "/login"} className={`${iconButton} hidden lg:grid`} aria-label={user ? t("account") : t("signIn")}>
              <UserIcon />
            </Link>
            <CartButton count={cart.count} label={t("cartCount", { count: cart.count })} />
            <MobileNav links={links} storeName={settings.storeName} signedIn={!!user} />
          </div>
        </div>
      </header>
      <CartDrawer
        currency={settings.currency}
        subtotalCents={cart.subtotalCents}
        freeShippingThresholdCents={settings.freeShippingThresholdCents}
        lines={cart.lines.map((l) => ({
          key: l.key,
          name: l.displayName,
          fullName: l.fullName,
          variantText: l.variantText,
          slug: l.product.slug,
          image: l.image,
          priceCents: l.unitCents,
          quantity: l.quantity,
          max: l.maxQuantity,
          custom: l.custom,
        }))}
      />
    </>
  );
}
