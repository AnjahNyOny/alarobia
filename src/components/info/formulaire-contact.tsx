"use client";

import { useActionState, useEffect, useRef } from "react";
import { sendContact } from "@/actions/contact";
import { Field, Form, SubmitButton } from "@/components/form";

/** « Écrivez-nous ». Les textes arrivent de la page : l'espace `help` ne part pas dans le navigateur. */
export function FormulaireContact({ textes, max }: { textes: Record<"message" | "messagePlaceholder" | "from" | "send", string>; max: number }) {
  const [state, action] = useActionState(sendContact, {});
  const form = useRef<HTMLFormElement>(null);
  // <Form> garde la saisie après l'envoi ; une fois le message parti, on la vide.
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);
  return (
    <Form ref={form} action={action} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Field as="textarea" taille="grande" name="message" label={textes.message} placeholder={textes.messagePlaceholder} maxLength={max} required error={state.fieldErrors?.message} />
      <Field taille="grande" name="contact" label={textes.from} placeholder="034 00 000 00" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={254} required error={state.fieldErrors?.contact} />
      {/* Champ piège (src/actions/contact.ts) : hors de l'affichage, donc du clavier et des lecteurs d'écran. */}
      <div className="hidden">
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      </div>
      <SubmitButton size="2xl" className="w-full">
        {textes.send}
      </SubmitButton>
      {state.ok && (
        <p role="status" className="rounded-[27px] bg-white px-5.5 py-4 text-[1.0625rem] font-semibold">
          {state.message}
        </p>
      )}
      {state.error && (
        // tabIndex -1 : <Form> y place le focus quand aucun champ n'est en cause.
        <p role="alert" tabIndex={-1} className="rounded-[27px] border-2 border-destructive bg-white px-5.5 py-4 text-[1.0625rem] font-semibold break-words">
          {state.error}
        </p>
      )}
    </Form>
  );
}
