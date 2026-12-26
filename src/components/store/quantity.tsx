"use client";

import { useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { setCartQuantity } from "@/actions/cart";
import { cn } from "@/lib/utils";

export function Stepper({
  value,
  max,
  onChange,
  disabled,
  size = "md",
  label,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** `lg` : deux ronds détachés, sans cadre autour (fiche d'un produit simple). */
  size?: "sm" | "md" | "lg";
  label: string;
}) {
  const t = useTranslations("common");
  const btn = cn(
    "grid place-items-center text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-35",
    size === "sm" ? "size-8" : size === "lg" ? "size-11 rounded-full border-2 border-foreground hover:bg-foreground hover:text-background" : "size-12"
  );
  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-center", size === "lg" ? "gap-1" : "rounded-full border border-input bg-card", disabled && "opacity-60")}>
      <button type="button" className={cn(btn, "rounded-l-full", size === "lg" && "rounded-full")} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label={t("decrease")}>
        <Minus className="size-3.5" aria-hidden />
      </button>
      <span aria-live="polite" className={cn("text-center text-sm font-medium tabular-nums", size === "sm" ? "w-7" : "w-9", size === "lg" && "text-[1.1875rem] font-bold")}>
        {value}
      </span>
      <button type="button" className={cn(btn, "rounded-r-full", size === "lg" && "rounded-full")} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={t("increase")}>
        <Plus className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** `lineKey` désigne la ligne du panier : un produit personnalisé de deux façons occupe deux lignes. */
export function CartLineControls({ lineKey, quantity, max, name }: { lineKey: string; quantity: number; max: number; name: string }) {
  const t = useTranslations("cart");
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-3">
      <Stepper size="sm" value={quantity} max={max} disabled={pending} label={t("quantityFor", { name })} onChange={(q) => start(() => setCartQuantity(lineKey, q))} />
      <button
        type="button"
        disabled={pending}
        onClick={() => start(() => setCartQuantity(lineKey, 0))}
        className="text-[0.8125rem] text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        {t("remove")}
        <span className="sr-only"> {name}</span>
      </button>
    </div>
  );
}
