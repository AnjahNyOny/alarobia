"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { Removed } from "./stock-grid";

/** Ce qui vient d'être retiré avec ses quantités, et de quoi revenir en arrière. Le bouton cliqué a disparu : le focus vient ici. */
export function RemovedNotice({ removed, onRestore }: { removed: Removed; onRestore: () => void }) {
  const t = useTranslations("admin.product");
  const tc = useTranslations("customizer.colors");
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), [removed]);
  const { count, last } = removed;
  const text =
    removed.kind === "size"
      ? last ? t("sizeRemovedLast") : t("sizeRemoved", { size: removed.label, count })
      : last ? t("colorRemovedLast") : t("colorRemoved", { color: tc(removed.color), count });
  return (
    <p role="status" className="mt-4 flex flex-wrap items-center gap-x-4 rounded-3xl bg-jaune px-5 py-1.5 text-[1.0625rem]">
      <span className="py-1.5">{text}</span>
      <button ref={button} type="button" onClick={onRestore} className="min-h-11 rounded-md font-bold underline underline-offset-4">
        {t("restore")}
      </button>
    </p>
  );
}
