"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Copie d'une valeur sans l'API du presse-papiers : vieux téléphones, page ouverte dans l'application Facebook. */
function copierAncien(value: string): boolean {
  const champ = document.createElement("textarea");
  champ.value = value;
  champ.readOnly = true;
  champ.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.appendChild(champ);
  champ.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    champ.remove();
  }
}

/** Copie une valeur à recopier ailleurs sans faute (numéro, référence). `label` : ce que fait le bouton, « Copier le numéro ». */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const t = useTranslations("common");
  const [copied, setCopied] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);
  const copier = async () => {
    const fait = await navigator.clipboard?.writeText(value).then(
      () => true,
      () => false,
    );
    if (!fait && !copierAncien(value)) return; // la valeur reste lisible à côté
    bouton.current?.focus(); // le champ provisoire de copierAncien l'a pris
    setCopied(true);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => setCopied(false), 2500);
  };
  return (
    <>
      <button
        ref={bouton}
        type="button"
        onClick={copier}
        aria-label={label}
        className={cn(
          "inline-flex h-11 min-w-22 shrink-0 items-center justify-center rounded-full border-2 border-foreground px-4 text-base font-[650] transition-colors lg:min-w-26",
          copied ? "bg-success text-white" : "hover:bg-foreground hover:text-white",
        )}
      >
        {copied ? t("copied") : t("copy")}
      </button>
      <span role="status" className="sr-only">
        {copied && t("copied")}
      </span>
    </>
  );
}
