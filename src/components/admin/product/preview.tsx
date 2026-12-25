"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { formatPrice, parseAmountToCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import { objectFor } from "./personalisation";
import type { Area } from "./sizes";

/** L'objet tel qu'on le voit en boutique, d'après la saisie : photo, nom, prix, surface imprimable de la taille du milieu. */
export function Preview({ name, photo, price, printPrice, template, area, currency }: { name: string; photo?: string; price: string; /** null : pas d'impression. */ printPrice: string | null; template: string; area: Area & { size: string }; currency: string }) {
  const t = useTranslations("admin.product");
  const locale = useLocale();
  const object = objectFor(template);
  const total = (price.trim() ? parseAmountToCents(price) : NaN) + (printPrice?.trim() ? parseAmountToCents(printPrice) : 0);
  const { width, height, size } = { ...area, width: area.width.trim(), height: area.height.trim() };
  const measured = width !== "" && height !== "";
  const text = object ? (size ? "previewFrameSize" : "previewFrame") : size ? "previewAreaSize" : "previewArea";
  const zone = object?.zone.map((part) => `${part * 100}%`);
  return (
    <section aria-labelledby="titre-apercu" className="rounded-[2.5rem] bg-rose p-7 sm:flex sm:items-center sm:gap-8 xl:block">
      <div className="sm:shrink-0">
        <h2 id="titre-apercu" className="mb-3.5 text-[1.0625rem]">
          {t("preview")}
        </h2>
        {object && zone ? (
          // Hauteur bornée : un tote bag ou une gourde, tout en hauteur, prendrait sinon tout l'écran.
          <div className="relative mx-auto w-fit">
            <Image src={object.image} alt="" width={object.dimensions[0]} height={object.dimensions[1]} sizes="270px" loading="eager" className="h-auto max-h-75 w-auto max-w-full sm:max-w-65" />
            <div aria-hidden className="absolute rounded-lg border-2 border-dashed border-foreground" style={{ left: zone[0], top: zone[1], width: zone[2], height: zone[3] }} />
          </div>
        ) : photo ? (
          <Image src={photo} alt="" width={320} height={400} sizes="270px" className="mx-auto aspect-[4/5] w-full max-w-56 rounded-3xl object-cover" />
        ) : (
          <p className="mx-auto grid aspect-[4/5] w-full max-w-56 min-w-40 place-items-center rounded-3xl border-2 border-dashed border-foreground p-4 text-center">{t("previewNoPhoto")}</p>
        )}
      </div>
      <div className="mt-4.5 min-w-0 text-lg leading-snug sm:mt-0 xl:mt-4.5">
        <p className={cn("text-2xl leading-tight font-bold tracking-[-0.02em] wrap-anywhere", !name && "hidden")}>{name}</p>
        {Number.isFinite(total) && total > 0 && <p>{template && printPrice !== null ? t("previewPrice", { price: formatPrice(total, currency, locale) }) : formatPrice(total, currency, locale)}</p>}
        {template && <p className="mt-3 text-[0.9375rem]">{measured ? t(text, { width, height, size }) : t("previewUnmeasured")}</p>}
      </div>
    </section>
  );
}
