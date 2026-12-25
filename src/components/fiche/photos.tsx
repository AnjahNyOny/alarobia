"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Photo d'un produit simple, dans la grande forme ronde : arrondie en bas sur téléphone, à gauche sur ordinateur, où
 * elle va jusqu'au bord droit de l'écran. Les autres photos sont des pastilles rondes dessous.
 */
export function Photos({ images, name, className }: { images: string[]; name: string; className?: string }) {
  const t = useTranslations("product");
  const [index, setIndex] = useState(0);
  return (
    <div className={cn("flex flex-col", className)}>
      <div className="relative h-[min(97.4vw,32rem)] overflow-hidden rounded-b-full bg-stone lg:h-auto lg:flex-1 lg:rounded-l-full lg:rounded-r-none">
        {/* Sur ordinateur, la photo couvre au moins la hauteur de la forme (816 px) : une photo carrée y est plus large que sa colonne. */}
        <Image key={images[index]} src={images[index]} alt={t("photoAlt", { name, n: index + 1 })} fill priority sizes="(min-width: 1632px) 50vw, (min-width: 1024px) 816px, 100vw" className="object-cover" />
      </div>
      {images.length > 1 && (
        <ul className="flex flex-wrap justify-center gap-3 px-4 pt-4 lg:pb-5">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={t("photo", { n: i + 1, total: images.length })}
                aria-current={i === index ? "true" : undefined}
                className={cn("relative block size-16 overflow-hidden rounded-full border-3 bg-stone", i === index ? "border-foreground" : "border-transparent hover:border-foreground/40")}
              >
                <Image src={src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
