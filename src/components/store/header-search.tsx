"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { iconButton, SearchIcon } from "./icons";

/** Champ de recherche du catalogue : formulaire simple, sans JavaScript pour l'envoi. */
export function SearchForm({ id, className, onKeyDown, onSubmit, inputRef }: { id?: string; className?: string; onKeyDown?: React.KeyboardEventHandler; onSubmit?: () => void; inputRef?: React.Ref<HTMLInputElement> }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  return (
    <form id={id} action={`/${locale}/products`} role="search" className={className} onKeyDown={onKeyDown} onSubmit={onSubmit}>
      <span className="relative block">
        <span className="pointer-events-none absolute inset-y-0 left-4.5 grid place-items-center">
          <SearchIcon />
        </span>
        <input
          ref={inputRef}
          name="q"
          type="search"
          placeholder={t("search")}
          aria-label={t("search")}
          className="h-13 w-full rounded-full border-2 border-foreground bg-background pr-5 pl-12.5 text-lg placeholder:text-muted-foreground"
        />
      </span>
    </form>
  );
}

/** Bouton de l'en-tête qui ouvre la recherche juste dessous. Se referme en changeant de page. */
export function HeaderSearch() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const closeOnEscape: React.KeyboardEventHandler = (e) => {
    if (e.key !== "Escape" || !open) return;
    e.preventDefault();
    setOpenOn(null);
    button.current?.focus();
  };

  return (
    <>
      <button ref={button} id="declencheur-recherche" type="button" aria-expanded={open} aria-controls="recherche-entete" aria-label={t("openSearch")} onClick={() => setOpenOn(open ? null : pathname)} onKeyDown={closeOnEscape} className={iconButton}>
        <SearchIcon />
      </button>
      {/* Placé par rapport à l'en-tête, dont il prend le fond (blanc ou orange). */}
      <div id="recherche-entete" hidden={!open} className="absolute inset-x-0 top-full bg-(--entete,var(--background)) pt-1 pb-5 shadow-[0_12px_12px_-12px_rgb(0_0_0/0.25)]">
        {open && <SearchForm inputRef={input} onKeyDown={closeOnEscape} className="container-page lg:max-w-3xl" />}
      </div>
    </>
  );
}
