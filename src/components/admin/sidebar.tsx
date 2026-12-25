"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { logout } from "@/actions/auth";
import { Logo } from "@/components/logo";
import { LanguageSwitcher } from "@/components/store/language-switcher";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Menu du back-office : barre noire à gauche, plein écran sur téléphone. Chaque groupe a sa couleur, celle de la bande de
 * ses pages. Libellés dans `admin.nav`.
 */
const GROUPES = [
  { key: null, actif: "bg-orange", texte: "text-orange", items: [{ href: "/admin", key: "today" }] },
  {
    key: "sales",
    actif: "bg-jaune",
    texte: "text-jaune",
    items: [
      { href: "/admin/orders", key: "orders" },
      { href: "/admin/make", key: "make" },
      { href: "/admin/customers", key: "customers" },
    ],
  },
  {
    key: "catalog",
    actif: "bg-rose",
    texte: "text-rose",
    items: [
      { href: "/admin/products", key: "products" },
      { href: "/admin/categories", key: "categories" },
      { href: "/admin/wednesday", key: "wednesday" },
      { href: "/admin/reviews", key: "reviews" },
    ],
  },
  {
    key: "tell",
    actif: "bg-ciel",
    texte: "text-ciel",
    items: [
      { href: "/admin/newsletter", key: "newsletter" },
      { href: "/admin/promotions", key: "promotions" },
    ],
  },
  {
    key: "store",
    actif: "bg-lilas",
    texte: "text-lilas",
    items: [
      { href: "/admin/shipping", key: "shipping" },
      { href: "/admin/settings", key: "settings" },
    ],
  },
] as const;

type Props = { toProcess: number; toMake: number; storeName: string; userName: string };

const ligne = "flex min-h-11 items-center gap-2.5 rounded-full px-4.5 text-[1.0625rem] font-semibold hover:bg-white/15";

/** `grand` : menu du téléphone, en titres de couleur. */
function Nav({ toProcess, toMake, userName, grand = false, onNavigate }: Props & { grand?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useTranslations("admin.nav");
  return (
    <>
      <nav aria-label={t("label")} className={grand ? "grid gap-6" : "grid gap-5"}>
        {GROUPES.map((g) => (
          <div key={g.key ?? "today"}>
            {g.key && <p className={cn("text-[0.9375rem] text-[#b5b5b5]", grand ? "mb-1" : "mb-1 px-4.5")}>{t(g.key)}</p>}
            <ul>
              {g.items.map(({ href, key }) => {
                const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
                const nombre = key === "orders" && toProcess > 0 ? { court: toProcess, long: t("toProcess", { count: toProcess }) } : key === "make" && toMake > 0 ? { court: t("objects", { count: toMake }), long: null } : null;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={
                        grand
                          ? cn("display flex min-h-12 items-center justify-between gap-4 text-[2.25rem]", g.texte, active && "underline decoration-3 underline-offset-6")
                          : cn(ligne, active && cn(g.actif, "text-foreground", ACTIF_SURVOL[g.actif]))
                      }
                    >
                      <span className="min-w-0">{t(key)}</span>
                      {nombre && (
                        <span className={cn("ml-auto shrink-0 font-bold tabular-nums", grand ? "font-sans text-xl tracking-normal" : "text-[0.9375rem]")} aria-label={nombre.long ?? undefined} role={nombre.long ? "img" : undefined}>
                          {nombre.court}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className={cn("border-t border-[#444] pt-4", grand ? "mt-7" : "mt-5")}>
        <Link href="/" className={cn(ligne, grand && "px-0")}>
          {t("viewStore")}
        </Link>
        {/* Même page, mêmes paramètres, autre langue ; la courante est soulignée et annoncée par aria-current. */}
        <LanguageSwitcher
          court={!grand}
          className={grand ? "" : "px-4.5"}
          listClassName="gap-x-4 gap-y-0"
          linkClassName="flex min-h-11 items-center text-[0.9375rem] text-white opacity-100 aria-[current]:font-bold"
        />
        <form action={logout}>
          <button type="submit" className={cn(ligne, "w-full cursor-pointer text-left", grand && "px-0")}>
            {t("signOut")}
          </button>
        </form>
        <p className={cn("truncate pt-1 text-sm text-[#b5b5b5]", !grand && "px-4.5")}>{t("signedInAs", { name: userName })}</p>
      </div>
    </>
  );
}

const ACTIF_SURVOL = { "bg-orange": "hover:bg-orange", "bg-jaune": "hover:bg-jaune", "bg-rose": "hover:bg-rose", "bg-ciel": "hover:bg-ciel", "bg-lilas": "hover:bg-lilas" } as const;

export function AdminSidebar(props: Props) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("admin.nav");
  const logo = <Logo variant="couleur-fond-sombre" name={props.storeName} loading="eager" className="h-8 min-[360px]:h-10 lg:h-13" />;
  return (
    <>
      <aside className="sur-noir fixed inset-y-0 left-0 z-30 hidden w-59 overflow-y-auto bg-foreground px-4 pt-5.5 pb-6 text-background [scrollbar-color:#555_transparent] [scrollbar-width:thin] lg:block">
        <Link href="/admin" className="mb-6.5 ml-2 inline-block rounded-md">
          {logo}
        </Link>
        <Nav {...props} />
      </aside>
      <div data-entete-admin className="sur-noir sticky top-0 z-30 flex h-16 items-center justify-between gap-2 bg-foreground pr-2.5 pl-4 text-background lg:hidden">
        <Link href="/admin" className="flex min-h-11 items-center">
          {logo}
        </Link>
        <div className="flex min-w-0 items-center">
          <Link href="/admin/orders" className="flex min-h-11 items-center rounded-full bg-jaune px-3 whitespace-nowrap min-[360px]:px-3.5 text-[0.9375rem] font-bold text-foreground">
            {t("ordersPill", { count: props.toProcess })}
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger id="declencheur-menu-admin" className="grid size-12 shrink-0 place-items-center" aria-label={t("openMenu")}>
              <Menu className="size-6" aria-hidden />
            </SheetTrigger>
            <SheetContent side="right" showCloseButton={false} className="sur-noir gap-0 overflow-y-auto bg-foreground p-0 text-base text-background data-[side=right]:w-full data-[side=right]:border-l-0 data-[side=right]:sm:max-w-none">
              <SheetHeader className="sr-only">
                <SheetTitle>{t("menuTitle")}</SheetTitle>
                <SheetDescription>{t("menuDescription")}</SheetDescription>
              </SheetHeader>
              <div className="flex h-16 shrink-0 items-center justify-between pr-2.5 pl-4">
                {logo}
                <SheetClose className="grid size-12 place-items-center" aria-label={t("closeMenu")}>
                  <X className="size-6" aria-hidden />
                </SheetClose>
              </div>
              <div className="px-5 pt-3 pb-8">
                <Nav {...props} grand onNavigate={() => setOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </>
  );
}
