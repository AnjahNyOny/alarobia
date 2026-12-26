"use client";

import { useActionState } from "react";
import { findOrder } from "@/actions/order-lookup";
import { Field, Form, SubmitButton } from "@/components/form";

/** Numéro et téléphone d'une commande. Les textes arrivent de la page : l'espace `order` ne part pas dans le navigateur. */
export function Chercher({ textes }: { textes: Record<"number" | "phone" | "submit", string> }) {
  const [state, action] = useActionState(findOrder, {});
  return (
    <Form action={action} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4.5 [--destructive:#ffffff] [&_[aria-invalid=true]]:border-jaune">
      <Field taille="grande" name="number" label={textes.number} placeholder="AL-482913" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={30} required error={state.fieldErrors?.number} />
      <Field taille="grande" name="phone" type="tel" label={textes.phone} placeholder="034 00 000 00" autoComplete="tel" maxLength={30} required error={state.fieldErrors?.phone} />
      {state.error && !state.fieldErrors && (
        // tabIndex -1 : <Form> y place le focus quand aucun champ n'est en cause.
        <p role="alert" tabIndex={-1} className="rounded-[27px] bg-white px-5.5 py-4 text-[1.0625rem] leading-snug font-semibold text-foreground">
          {state.error}
        </p>
      )}
      <SubmitButton size="2xl" variant="jaune" className="h-auto min-h-14.5 w-full py-2 whitespace-normal">
        {textes.submit}
      </SubmitButton>
    </Form>
  );
}
