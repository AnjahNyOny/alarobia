"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { declarePayment } from "@/actions/payment";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";

export function PaymentReferenceForm({ orderId, current }: { orderId: string; current: string | null }) {
  const t = useTranslations("payment");
  const [state, action] = useActionState(declarePayment.bind(null, orderId), {});
  return (
    <Form action={action} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <Field taille="grande" label={t("referenceLabel")} name="reference" defaultValue={current ?? ""} key={current ?? "vide"} error={state.fieldErrors?.reference} required autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} />
      <FormAlert state={state} />
      <SubmitButton size="2xl" className="h-auto min-h-13.5 w-full py-2 whitespace-normal">
        {current ? t("referenceUpdate") : t("referenceSubmit")}
      </SubmitButton>
    </Form>
  );
}
