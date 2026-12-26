"use client";

import { useActionState, useTransition } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { applyPromo, removePromo } from "@/actions/cart";
import { Field, Form, SubmitButton } from "@/components/form";

/** Code promo du panier : replié tant qu'on ne le demande pas ; une fois appliqué, la remise et de quoi le retirer. */
export function PromoForm({ applied }: { applied: { code: string; label: string; montant: string } | null }) {
  const t = useTranslations("cart");
  const [state, action] = useActionState(applyPromo, {});
  const [pending, start] = useTransition();

  if (applied)
    return (
      <div className="flex min-h-11 items-center justify-between gap-3 text-[1.0625rem]">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2">
          <strong className="break-all">{applied.code}</strong>
          {applied.label}
          <button type="button" disabled={pending} onClick={() => start(() => removePromo())} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted" aria-label={t("promoRemove", { code: applied.code })}>
            <X className="size-4" aria-hidden />
          </button>
        </span>
        <b className="font-bold whitespace-nowrap tabular-nums">−{applied.montant}</b>
      </div>
    );

  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4 hover:decoration-2">{t("promoHave")}</summary>
      <Form action={action} className="grid max-w-110 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 pt-1 pb-4">
        <Field taille="grande" label={t("promoLabel")} name="code" autoComplete="off" autoCapitalize="characters" error={state.error} />
        <SubmitButton size="2xl" className="mt-8 px-5">
          {t("promoApply")}
        </SubmitButton>
      </Form>
    </details>
  );
}
