"use client";

import { useActionState, useEffect, useEffectEvent, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { saveWednesday } from "@/actions/admin/wednesday";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";
import { buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";

type Pick = { id: string; date: string; productId: string; title: string; titleEn: string; titleMg: string };

/** `nextDate` : premier mercredi libre, proposé pour un nouveau choix. `titleMax` : limite du schéma, lue par la page. */
export function WednesdayForm({ pick, nextDate, titleMax, products }: { pick?: Pick; nextDate: string; titleMax: number; products: { id: string; label: string }[] }) {
  const [state, action] = useActionState(saveWednesday.bind(null, pick?.id ?? null), {});
  const t = useTranslations("admin.wednesday.form");
  const ta = useTranslations("admin");
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const onSuccess = useEffectEvent(() => (pick ? router.push("/admin/wednesday") : form.current?.reset()));
  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message);
      onSuccess();
    }
  }, [state]);
  const e = state.fieldErrors ?? {};
  // Un produit retiré de la vente depuis n'est plus dans la liste : il faut en choisir un autre.
  const productId = products.some((p) => p.id === pick?.productId) ? pick?.productId : "";
  return (
    <Form ref={form} action={action} className="grid gap-4">
      <Field label={t("date")} name="date" type="date" defaultValue={pick?.date ?? nextDate} error={e.date} required hint={t("dateHint")} />
      <Field as="select" label={t("product")} name="productId" defaultValue={productId} error={e.productId} required hint={t("productHint")}>
        <option value="">{t("productNone")}</option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </Field>
      <Field label={t("title")} name="title" defaultValue={pick?.title} error={e.title} optional={ta("optional")} maxLength={titleMax} hint={t("titleHint", { max: titleMax })} />
      <Field label={t("titleEn")} name="titleEn" lang="en" defaultValue={pick?.titleEn} error={e.titleEn} optional={ta("optional")} maxLength={titleMax} />
      <Field label={t("titleMg")} name="titleMg" lang="mg" defaultValue={pick?.titleMg} error={e.titleMg} optional={ta("optional")} maxLength={titleMax} />
      {state.error && <FormAlert state={state} />}
      <div className="flex flex-wrap gap-2">
        {pick && (
          <Link href="/admin/wednesday" className={buttonVariants({ variant: "outline", size: "md" })}>
            {ta("common.cancel")}
          </Link>
        )}
        <SubmitButton className="flex-1">{pick ? t("save") : t("create")}</SubmitButton>
      </div>
    </Form>
  );
}
