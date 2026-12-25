"use client";

import { useId, useRef, useState, useTransition, type RefObject } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { addToCart } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { VariantOption } from "@/lib/variants";
import { useCartUI } from "./cart-context";
import { Stepper } from "./quantity";

export function StockStatus({ stock }: { stock: number }) {
  const t = useTranslations("product");
  return (
    <p className="flex items-center gap-2 text-sm font-medium">
      <span className={`size-2 rounded-full ${stock === 0 ? "bg-muted-foreground/50" : stock <= LOW_STOCK_THRESHOLD ? "bg-warning" : "bg-success"}`} aria-hidden />
      {stock === 0 ? t("stockOut") : stock <= LOW_STOCK_THRESHOLD ? t("stockLow", { count: stock }) : t("stockIn")}
    </p>
  );
}

export function VariantPicker({
  variants,
  value,
  onChange,
  error,
  firstRadioRef,
}: {
  variants: VariantOption[];
  value: string;
  onChange: (id: string) => void;
  error?: boolean;
  firstRadioRef?: RefObject<HTMLInputElement | null>;
}) {
  const t = useTranslations("product");
  const errorId = useId();
  const selected = variants.find((v) => v.id === value);
  const firstAvailable = variants.findIndex((v) => v.stock > 0);
  const focusIndex = firstAvailable >= 0 ? firstAvailable : 0;

  return (
    <fieldset className="min-w-0" aria-describedby={error ? errorId : undefined}>
      <legend className="display-sm text-lg">
        {t("size")}{" "}
        {selected && <span className="font-sans text-base font-normal text-muted-foreground [font-stretch:100%]">{selected.label}</span>}
      </legend>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {variants.map((v, i) => {
          const out = v.stock === 0;
          const isSelected = value === v.id;
          return (
            <label key={v.id} className="relative">
              <input
                ref={i === focusIndex ? firstRadioRef : undefined}
                type="radio"
                name="taille"
                value={v.id}
                checked={isSelected}
                disabled={out}
                aria-label={out ? t("sizeOut", { size: v.label }) : v.label}
                onChange={() => onChange(v.id)}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
              <span
                aria-hidden
                className={cn(
                  "display-sm flex h-12 min-w-13 items-center justify-center rounded-sm border px-3.5 text-lg transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40",
                  out
                    ? "border-dashed border-input text-muted-foreground line-through opacity-60"
                    : isSelected
                      ? "border-2 border-foreground bg-highlight/45 text-foreground"
                      : "border-input bg-card hover:border-foreground/60",
                )}
              >
                {v.label}
              </span>
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-destructive">
          {t("sizeRequired")}
        </p>
      )}
    </fieldset>
  );
}

export function AddToCart({
  productId,
  stock,
  variants = [],
  variantId: controlledVariantId,
  onVariantChange,
  priceCents,
  currency,
  className,
  children,
}: {
  productId: string;
  stock: number;
  variants?: VariantOption[];
  variantId?: string;
  onVariantChange?: (id: string) => void;
  /** Prix d'un article : le bouton écrit alors le total de la quantité choisie, et prend la grande forme. */
  priceCents?: number;
  currency?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const t = useTranslations("product");
  const tf = useTranslations("fiche.achat");
  const locale = useLocale();
  const [internalVariantId, setInternalVariantId] = useState("");
  const variantId = controlledVariantId ?? internalVariantId;
  const [sizeError, setSizeError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const total = priceCents === undefined ? null : formatPrice(priceCents * quantity, currency, locale);
  const [pending, start] = useTransition();
  const { setOpen } = useCartUI();
  const firstRadioRef = useRef<HTMLInputElement>(null);

  const selected = variants.find((v) => v.id === variantId) ?? null;
  const activeStock = variants.length > 0 ? (selected ? selected.stock : stock) : stock;
  const max = Math.min(activeStock, 10);

  const selectVariant = (id: string) => {
    if (onVariantChange) onVariantChange(id);
    else setInternalVariantId(id);
    setSizeError(false);
    const v = variants.find((x) => x.id === id);
    if (v) setQuantity((q) => Math.max(1, Math.min(q, v.stock, 10)));
  };

  const handleAdd = () => {
    if (variants.length > 0 && !variantId) {
      setSizeError(true);
      firstRadioRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      firstRadioRef.current?.focus();
      return;
    }
    start(async () => {
      const res = await addToCart(productId, quantity, variantId || undefined);
      if (res.error) toast.error(res.error);
      // Après un `await`, React ne compte plus la mise à jour dans la transition : sans `start`, le tiroir s'ouvrirait
      // seul, sur le panier d'avant l'ajout, puis les lignes arriveraient un rendu plus tard. Base UI viserait alors
      // pour le focus un élément de l'ancien contenu, déjà remplacé, et le focus resterait derrière le tiroir.
      else start(() => setOpen(true));
    });
  };

  return (
    <div className={cn("grid gap-4", className)}>
      {variants.length > 0 && <VariantPicker variants={variants} value={variantId} onChange={selectVariant} error={sizeError} firstRadioRef={firstRadioRef} />}
      <StockStatus stock={activeStock} />
      {activeStock === 0 ? (
        <div className="flex gap-3">
          <Button size="xl" disabled className="flex-1">
            {t("soldOut")}
          </Button>
          {children}
        </div>
      ) : (
        // À 320 px, le sélecteur de quantité, le bouton et le favori ne tiennent pas sur une ligne : le bouton passe dessous.
        <div className="flex flex-wrap gap-3">
          <Stepper size={total ? "lg" : "md"} value={quantity} max={max} onChange={setQuantity} disabled={pending} label={t("quantity")} />
          <Button
            size={total ? "2xl" : "xl"}
            className={cn("flex-1", total && "h-auto min-h-13.5 py-2 text-center whitespace-normal sm:flex-none max-sm:basis-full")}
            disabled={pending}
            // Le bouton garde le focus pendant l'ajout : le tiroir le lui rend en se fermant, et en cas d'erreur il reste dessus.
            focusableWhenDisabled
            onClick={handleAdd}
          >
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {total ? tf("ajouter", { prix: total }) : t("add")}
          </Button>
          {children}
        </div>
      )}
    </div>
  );
}
