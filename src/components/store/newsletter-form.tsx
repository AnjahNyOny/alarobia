"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { subscribeNewsletter } from "@/actions/shop";
import { Form, SubmitButton } from "@/components/form";

export function NewsletterForm() {
  const t = useTranslations("footer");
  const [state, action] = useActionState(subscribeNewsletter, {});
  if (state.ok)
    return (
      <p role="status" className="text-sm">
        {state.message}
      </p>
    );
  return (
    <Form action={action} className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="rakoto@exemple.mg"
          aria-label={t("newsletterLabel")}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "lettre-erreur" : undefined}
          className="h-11 min-w-0 flex-1 basis-48 rounded-full border border-primary-foreground/60 bg-transparent px-5 text-base text-primary-foreground placeholder:text-primary-foreground/70 aria-invalid:border-2 aria-invalid:border-primary-foreground"
        />
        <SubmitButton variant="clair" className="h-11">{t("subscribe")}</SubmitButton>
      </div>
      {state.error && (
        <p id="lettre-erreur" role="alert" className="text-sm">
          {state.error}
        </p>
      )}
    </Form>
  );
}
