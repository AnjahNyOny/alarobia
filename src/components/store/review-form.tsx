"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { submitReview } from "@/actions/shop";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";
import { cn } from "@/lib/utils";

export function ReviewForm({ productId, initial }: { productId: string; initial?: { rating: number; comment: string } }) {
  const t = useTranslations("product");
  const [state, action] = useActionState(submitReview, {});
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [hover, setHover] = useState(0);
  return (
    <Form action={action} className="grid gap-5 [&_label]:text-base [&_label]:font-bold [&_textarea]:rounded-[27px] [&_textarea]:border-2 [&_textarea]:border-foreground [&_textarea]:px-5.5 [&_textarea]:py-4 [&_textarea]:text-[1.0625rem]">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      <fieldset aria-describedby={state.fieldErrors?.rating ? "note-erreur" : undefined}>
        <legend className="text-base font-bold">{t("yourRating")}</legend>
        <div className="mt-1 -ml-2 flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} aria-label={t("stars", { n })} aria-pressed={rating === n} className="grid size-11 place-items-center rounded-full">
              <Star className={cn("size-7 transition-colors", n <= (hover || rating) ? "fill-foreground text-foreground" : "text-foreground/30")} strokeWidth={1.5} aria-hidden />
            </button>
          ))}
        </div>
        {state.fieldErrors?.rating && <p id="note-erreur" className="mt-1.5 text-sm text-destructive">{state.fieldErrors.rating}</p>}
      </fieldset>
      <Field as="textarea" label={t("yourReview")} name="comment" defaultValue={initial?.comment} error={state.fieldErrors?.comment} placeholder={t("placeholder")} required />
      <FormAlert state={state} />
      <div>
        <SubmitButton size="2xl" className="h-auto min-h-13.5 py-2 whitespace-normal">{initial ? t("update") : t("publish")}</SubmitButton>
      </div>
    </Form>
  );
}
