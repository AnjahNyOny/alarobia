"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { createPromo } from "@/actions/admin/promotions";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { currencyLabel, formatPrice, parseAmountToCents } from "@/lib/format";
import { remisePromo, valeurPromo } from "@/lib/promo";
import { cn } from "@/lib/utils";
import { BigField } from "./product/fields";

/** Harona de l'exemple, ou l'achat minimum s'il est plus haut. */
const EXEMPLE_CENTS = 8_000_000;
type Type = "PERCENT" | "FIXED";
/** Ce que BigField peut afficher. */
type Champ = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const DEPART: Record<Type, string> = { PERCENT: "10", FIXED: "5 000" };

/** Passe la saisie en majuscules sans déplacer le curseur. Pas pendant une composition (claviers Android) : le texte serait doublé. */
function enMajuscules(input: HTMLInputElement) {
  const { value, selectionStart, selectionEnd } = input;
  const upper = value.toUpperCase();
  if (upper === value) return;
  input.value = upper;
  input.setSelectionRange(selectionStart, selectionEnd);
}

/** `aujourdhui` : jour courant à Madagascar (AAAA-MM-JJ), première date de fin possible. */
export function FormulaireCode({ currency, aujourdhui }: { currency: string; aujourdhui: string }) {
  const [state, action] = useActionState(createPromo, {});
  const t = useTranslations("admin.promotions.form");
  const locale = useLocale();
  const form = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<Type>("PERCENT");
  const [valeur, setValeur] = useState(DEPART.PERCENT);
  const [minimum, setMinimum] = useState("");

  const choisir = (next: Type) => {
    setType(next);
    setValeur(DEPART[next]);
  };
  // Code créé : le formulaire repart à neuf, les champs suivis par React ici, les autres par `reset`.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      choisir("PERCENT");
      setMinimum("");
    }
  }
  useEffect(() => {
    if (!state.ok) return;
    toast.success(state.message);
    form.current?.reset();
  }, [state]);

  const e = state.fieldErrors ?? {};
  const unit = currencyLabel(currency);
  const value = valeurPromo(type, valeur);
  const from = Math.max(EXEMPLE_CENTS, parseAmountToCents(minimum) || 0);
  const price = (cents: number) => formatPrice(cents, currency, locale);
  return (
    // Rouge foncé : celui du site n'atteint pas 4,5:1 sur le bleu ciel du panneau.
    <Form ref={form} action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5 [--destructive:#8f1d16]">
      <BigField
        label={t("code")}
        name="code"
        error={e.code}
        required
        maxLength={24}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="[&_input]:uppercase"
        onInput={(ev: React.SyntheticEvent<Champ>) => {
          if (!(ev.nativeEvent as InputEvent).isComposing) enMajuscules(ev.currentTarget as HTMLInputElement);
        }}
        onCompositionEnd={(ev: React.SyntheticEvent<Champ>) => enMajuscules(ev.currentTarget as HTMLInputElement)}
      />
      <fieldset className="min-w-0">
        <legend className="sr-only">{t("type")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["PERCENT", "FIXED"] as const).map((key) => (
            <label
              key={key}
              className={cn(
                "relative flex h-11.5 min-w-15 cursor-pointer items-center justify-center rounded-full border-2 border-foreground px-4.5 font-semibold transition-colors hover:bg-foreground hover:text-background has-checked:bg-foreground has-checked:text-background",
                "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring",
              )}
            >
              <input type="radio" name="type" value={key} checked={type === key} onChange={() => choisir(key)} className="absolute inset-0 cursor-pointer appearance-none rounded-[inherit] outline-none" />
              {key === "PERCENT" ? t("typePercent") : t("typeFixed", { currency: unit })}
            </label>
          ))}
        </div>
      </fieldset>
      <BigField label={type === "PERCENT" ? t("valuePercent") : t("valueFixed", { currency: unit })} name="value" inputMode="decimal" autoComplete="off" required value={valeur} onChange={(ev: React.SyntheticEvent<Champ>) => setValeur(ev.currentTarget.value)} error={e.value} />
      <BigField label={t("minSubtotal", { currency: unit })} name="minSubtotal" inputMode="decimal" autoComplete="off" placeholder={t("noMinimum")} value={minimum} onChange={(ev: React.SyntheticEvent<Champ>) => setMinimum(ev.currentTarget.value)} error={e.minSubtotal} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-3 gap-y-4.5 min-[375px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] [&_input]:px-3 [&_input]:text-base [&_::-webkit-calendar-picker-indicator]:ml-0">
        <BigField label={t("maxUses")} name="maxUses" inputMode="numeric" autoComplete="off" placeholder={t("noLimit")} error={e.maxUses} />
        <BigField label={t("expiresAt")} name="expiresAt" type="date" min={aujourdhui} error={e.expiresAt} />
      </div>
      <p aria-live="polite" className="rounded-[1.375rem] bg-white px-4.5 py-3.5 text-[1.0625rem] leading-snug">
        {value === null ? t("exampleMissing") : t("example", { from: price(from), to: price(from - remisePromo({ type, value }, from)) })}
      </p>
      {state.error && !state.fieldErrors && <FormAlert state={state} />}
      <SubmitButton size="2xl" className="w-full text-base font-semibold">
        {t("create")}
      </SubmitButton>
    </Form>
  );
}
