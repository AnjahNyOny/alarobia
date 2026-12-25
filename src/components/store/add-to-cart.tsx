"use client";

import { useId, useRef, useState, useTransition, type RefObject } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { addToCart } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { COLORS } from "@/lib/colors";
import { isStockColor, LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { chooseColor, chosenVariant, missingChoice, stockOf, type Choice } from "@/lib/variant-choice";
import { colorsOf, sizesOf, type VariantOption } from "@/lib/variants";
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

const legendValue = "font-sans text-base font-normal text-muted-foreground [font-stretch:100%]";

/** Pastilles des couleurs tenues en stock ; la couleur choisie est écrite en toutes lettres à côté du titre. */
export function ColorPicker({
  legend,
  variants,
  value,
  onChange,
  error,
  firstRadioRef,
}: {
  legend: string;
  variants: VariantOption[];
  value: string;
  onChange: (color: string) => void;
  error?: boolean;
  firstRadioRef?: RefObject<HTMLInputElement | null>;
}) {
  const t = useTranslations("product");
  const colorName = useTranslations("customizer.colors");
  const errorId = useId();
  // Deux choix de couleur peuvent être à l'écran en même temps (personnalisation) : chacun son groupe de boutons radio.
  const name = useId();
  const colors = colorsOf(variants).map((key) => ({ key, out: stockOf(variants, { size: "", color: key }) === 0 }));
  const focusIndex = Math.max(0, colors.findIndex((c) => !c.out));

  return (
    <fieldset className="min-w-0" aria-describedby={error ? errorId : undefined}>
      <legend className="display-sm text-lg">
        {legend} {isStockColor(value) && <span className={legendValue}>{colorName(value)}</span>}
      </legend>
      {/* Les pastilles, plus petites que leur zone tactile, s'alignent sur le titre. */}
      <div className="mt-1.5 -ml-1.5 flex flex-wrap gap-1.5">
        {colors.map(({ key, out }, i) => (
          <label key={key} title={colorName(key)} className="relative size-11">
            <input
              ref={i === focusIndex ? firstRadioRef : undefined}
              type="radio"
              name={name}
              value={key}
              checked={value === key}
              disabled={out}
              aria-label={out ? t("colorOut", { color: colorName(key) }) : colorName(key)}
              onChange={() => onChange(key)}
              className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
            <span
              aria-hidden
              className={cn(
                "pointer-events-none block size-full rounded-full border-2 p-1 peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40",
                value === key ? "border-foreground" : "border-transparent",
                !out && value !== key && "peer-hover:border-foreground/40",
              )}
            >
              <span className={cn("relative block size-full overflow-hidden rounded-full border border-foreground/30", out && "opacity-45")} style={{ background: COLORS[key] }}>
                {/* Barre d'une couleur épuisée : blanche bordée de noir, lisible sur les dix teintes. */}
                {out && <span className="absolute top-1/2 -left-1 h-1 w-12 -translate-y-1/2 -rotate-45 border-y border-black bg-white" />}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-destructive">
          {t("colorRequired")}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Choix de la case de stock : la couleur, puis la taille, selon ce que le produit propose. Le choix peut être
 * incomplet ; c'est `chosenVariant` qui en tire la case, une fois tout choisi.
 */
export function VariantPicker({
  variants,
  value,
  onChange,
  error,
  firstRadioRef,
}: {
  variants: VariantOption[];
  value: Choice;
  onChange: (choice: Choice) => void;
  error?: boolean;
  /** Reçoit le premier bouton disponible de ce qui manque en premier (couleur, sinon taille). */
  firstRadioRef?: RefObject<HTMLInputElement | null>;
}) {
  const t = useTranslations("product");
  const errorId = useId();
  const missing = missingChoice(variants, value);
  const sizes = sizesOf(variants).map((label) => ({ label, out: stockOf(variants, { size: label, color: value.color }) === 0 }));
  const focusIndex = Math.max(0, sizes.findIndex((s) => !s.out));
  const sizeError = error && missing.includes("size");

  return (
    <>
      {colorsOf(variants).length > 0 && (
        <ColorPicker
          legend={t("color")}
          variants={variants}
          value={value.color}
          onChange={(color) => onChange(chooseColor(variants, value, color))}
          error={error && missing.includes("color")}
          firstRadioRef={missing[0] === "color" ? firstRadioRef : undefined}
        />
      )}
      {sizes.length > 0 && (
        <fieldset className="min-w-0" aria-describedby={sizeError ? errorId : undefined}>
          <legend className="display-sm text-lg">
            {t("size")} {value.size && <span className={legendValue}>{value.size}</span>}
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {sizes.map(({ label, out }, i) => (
              <label key={label} className="relative">
                <input
                  ref={i === focusIndex && missing[0] !== "color" ? firstRadioRef : undefined}
                  type="radio"
                  name="taille"
                  value={label}
                  checked={value.size === label}
                  disabled={out}
                  aria-label={out ? t("sizeOut", { size: label }) : label}
                  onChange={() => onChange({ ...value, size: label })}
                  className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
                <span
                  aria-hidden
                  className={cn(
                    "display-sm flex h-12 min-w-13 items-center justify-center rounded-sm border px-3.5 text-lg transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40",
                    out
                      ? "border-dashed border-input text-muted-foreground line-through opacity-60"
                      : value.size === label
                        ? "border-2 border-foreground bg-highlight/45 text-foreground"
                        : "border-input bg-card hover:border-foreground/60",
                  )}
                >
                  {label}
                </span>
              </label>
            ))}
          </div>
          {sizeError && (
            <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-destructive">
              {t("sizeRequired")}
            </p>
          )}
        </fieldset>
      )}
    </>
  );
}

export function AddToCart({
  productId,
  stock,
  variants = [],
  choice: controlledChoice,
  onChoiceChange,
  priceCents,
  currency,
  className,
  children,
}: {
  productId: string;
  stock: number;
  variants?: VariantOption[];
  /** Choix tenu par le parent (personnalisation) ; sinon, par ce composant. */
  choice?: Choice;
  onChoiceChange?: (choice: Choice) => void;
  /** Prix d'un article : le bouton écrit alors le total de la quantité choisie, et prend la grande forme. */
  priceCents?: number;
  currency?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const t = useTranslations("product");
  const tf = useTranslations("fiche.achat");
  const locale = useLocale();
  const [ownChoice, setOwnChoice] = useState<Choice>({ size: "", color: "" });
  const choice = controlledChoice ?? ownChoice;
  const [choiceError, setChoiceError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const total = priceCents === undefined ? null : formatPrice(priceCents * quantity, currency, locale);
  const [pending, start] = useTransition();
  const { setOpen } = useCartUI();
  const firstRadioRef = useRef<HTMLInputElement>(null);

  const selected = chosenVariant(variants, choice);
  const activeStock = selected ? selected.stock : stock;
  const max = Math.min(activeStock, 10);

  const choose = (next: Choice) => {
    if (onChoiceChange) onChoiceChange(next);
    else setOwnChoice(next);
    setChoiceError(false);
    const v = chosenVariant(variants, next);
    if (v) setQuantity((q) => Math.max(1, Math.min(q, v.stock, 10)));
  };

  const handleAdd = () => {
    if (variants.length > 0 && !selected) {
      setChoiceError(true);
      firstRadioRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      firstRadioRef.current?.focus();
      return;
    }
    start(async () => {
      const res = await addToCart(productId, quantity, selected?.id);
      if (res.error) toast.error(res.error);
      // Après un `await`, React ne compte plus la mise à jour dans la transition : sans `start`, le tiroir s'ouvrirait
      // seul, sur le panier d'avant l'ajout, puis les lignes arriveraient un rendu plus tard. Base UI viserait alors
      // pour le focus un élément de l'ancien contenu, déjà remplacé, et le focus resterait derrière le tiroir.
      else start(() => setOpen(true));
    });
  };

  return (
    <div className={cn("grid gap-4", className)}>
      {variants.length > 0 && <VariantPicker variants={variants} value={choice} onChange={choose} error={choiceError} firstRadioRef={firstRadioRef} />}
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
