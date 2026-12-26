"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Rangée des rayons du catalogue. Sur petit écran elle défile dans son cadre :
 * à l'arrivée, on amène le rayon ouvert dans le champ, sans faire bouger la page.
 */
export function AisleStrip({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = ref.current;
    const current = strip?.querySelector<HTMLElement>("[aria-current]");
    if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
  });
  return (
    // Marges négatives : la rangée va jusqu'aux bords de l'écran, et l'anneau de focus n'est pas coupé.
    <nav ref={ref} aria-label={label} className={cn("relative -mx-4 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:-mx-2 lg:px-2", className)}>
      {children}
    </nav>
  );
}
