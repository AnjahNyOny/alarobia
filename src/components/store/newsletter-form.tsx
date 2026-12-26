"use client";

import { useActionState, useId } from "react";
import { useTranslations } from "next-intl";
import { subscribeNewsletter } from "@/actions/shop";
import { Form, SubmitButton } from "@/components/form";

/**
 * Inscription à la lettre d'information. Dans le pied de page, une ligne compacte ; avec `grand` (page Ce mercredi), un
 * champ blanc au libellé visible et un bouton jaune, sur fond noir. Les deux sont sur la même page : leurs libellés diffèrent.
 */
export function NewsletterForm({ grand }: { grand?: { label: string; bouton: string } }) {
  const t = useTranslations("footer");
  const id = useId();
  const [state, action] = useActionState(subscribeNewsletter, {});
  if (state.ok)
    return (
      <p role="status" className={grand ? "text-lg" : "text-sm"}>
        {state.message}
      </p>
    );
  const champ = {
    name: "email",
    type: "email",
    required: true,
    autoComplete: "email",
    placeholder: "rakoto@exemple.mg",
    "aria-invalid": state.error ? true : undefined,
    "aria-describedby": state.error ? `${id}-erreur` : undefined,
  } as const;
  return (
    <Form action={action} className="grid gap-2">
      {grand ? (
        <>
          <label htmlFor={`${id}-email`} className="font-bold">
            {grand.label}
          </label>
          <input {...champ} id={`${id}-email`} className="h-13.5 w-full rounded-full border-2 border-white bg-white px-5.5 text-[1.0625rem] font-medium text-foreground placeholder:text-muted-foreground" />
          <SubmitButton size="2xl" variant="jaune" className="mt-1.5 w-full">
            {grand.bouton}
          </SubmitButton>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <input
            {...champ}
            aria-label={t("newsletterLabel")}
            className="h-11 min-w-0 flex-1 basis-48 rounded-full border border-primary-foreground/60 bg-transparent px-5 text-base text-primary-foreground placeholder:text-primary-foreground/70 aria-invalid:border-2 aria-invalid:border-primary-foreground"
          />
          <SubmitButton variant="clair" className="h-11">{t("subscribe")}</SubmitButton>
        </div>
      )}
      {state.error && (
        <p id={`${id}-erreur`} role="alert" className={grand ? "text-base" : "text-sm"}>
          {state.error}
        </p>
      )}
    </Form>
  );
}
