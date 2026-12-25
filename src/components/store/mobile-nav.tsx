"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/logo";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { SearchForm } from "./header-search";
import { CloseIcon, iconButton, MenuIcon } from "./icons";
import { LanguageSwitcher } from "./language-switcher";

// Décor : téléchargé à la première ouverture du menu, rien au chargement des pages.
const MenuHarona = dynamic(() => import("./menu-harona").then((m) => m.MenuHarona), { ssr: false });

/** Menu du téléphone : un écran entier, les liens en grand, puis les langues et la recherche. */
export function MobileNav({ links, storeName, signedIn }: { links: { href: string; label: string }[]; storeName: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("nav");
  const close = () => setOpen(false);
  const entries = [...links, signedIn ? { href: "/account", label: t("account") } : { href: "/login", label: t("signIn") }];
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {/* Identifiant fixe : un useId généré dans la mise en page asynchrone peut différer entre serveur et navigateur. */}
      <SheetTrigger id="declencheur-menu" className={`${iconButton} lg:hidden`} aria-label={t("openMenu")}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent showCloseButton={false} className="gap-0 overflow-y-auto bg-lilas text-base text-foreground shadow-none data-[side=right]:w-full data-[side=right]:border-l-0 data-[side=right]:sm:max-w-none">
        <SheetTitle className="sr-only">{t("menu")}</SheetTitle>
        <div className="flex h-16 shrink-0 items-center justify-between pr-2.5 pl-4 sm:pl-6">
          <Link href="/" prefetch={false} onClick={close} aria-label={t("home", { name: storeName })} className="flex min-h-11 items-center">
            <Logo name={storeName} className="h-9" />
          </Link>
          <SheetClose className={iconButton} aria-label={t("closeMenu")}>
            <CloseIcon />
          </SheetClose>
        </div>
        <nav aria-label={t("menu")} className="px-4 pt-8 sm:px-6">
          <ul>
            {entries.map((l) => (
              <li key={l.href}>
                {/* La taille suit la largeur de l'écran sous 390 px : « Personnaliser » tient toujours sur une ligne. */}
                <Link href={l.href} prefetch={false} onClick={close} className="display flex min-h-14 w-fit items-center text-[min(3.125rem,12.8vw)] leading-[0.88] decoration-4 underline-offset-4 hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <LanguageSwitcher underlined className="px-4 pt-5 font-[650] sm:px-6" linkClassName="flex min-h-11 items-center text-base" />
        <SearchForm onSubmit={close} className="px-4 pt-3 pb-8 sm:max-w-md sm:px-6" />
        <MenuHarona />
      </SheetContent>
    </Sheet>
  );
}
