"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { deleteWednesday, saveWednesday } from "@/actions/admin/wednesday";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Supprimer } from "./interrupteur";
import { boutonBord, Volet } from "./kit";
import { BigField } from "./product/fields";

type Pick = { id: string; date: string; jour: string; productId: string; title: string; titleEn: string; titleMg: string };

const FORMULAIRE = "mercredi";

/** Amène au formulaire et place le focus sur son premier champ ; au téléphone, il est sous la liste. */
function allerAuFormulaire() {
  const volet = document.getElementById(FORMULAIRE);
  const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  volet?.querySelector<HTMLInputElement>("input[name=date]")?.focus({ preventScroll: true });
  volet?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "start" });
}

/** Un lien vers le formulaire vient d'être suivi : le prochain formulaire affiché prend le focus. */
let attendu = false;

/** « Modifier » d'une ligne, « Ajouter un mercredi » de la bande : `edit` absent, c'est l'ajout. */
export function LienMercredi({ edit, actuel, label, className, children }: { edit?: string; actuel?: string; label?: string; className?: string; children: React.ReactNode }) {
  return (
    <Link
      href={edit ? `/admin/wednesday?edit=${edit}` : "/admin/wednesday"}
      scroll={false}
      aria-label={label}
      aria-current={edit && edit === actuel ? "true" : undefined}
      className={className}
      onClick={(ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        if (edit === actuel) allerAuFormulaire();
        else attendu = true;
      }}
    >
      {children}
    </Link>
  );
}

/**
 * Ajout, ou modification du mercredi de l'adresse (`?edit=`). À monter avec `key={pick?.id ?? "nouveau"}`.
 * `nextDate` : premier mercredi libre, proposé pour un nouveau choix. `titleMax` : limite du schéma, lue par la page.
 */
export function WednesdayForm({ pick, nextDate, titleMax, products }: { pick?: Pick; nextDate: string; titleMax: number; products: { id: string; label: string }[] }) {
  const [state, action] = useActionState(saveWednesday.bind(null, pick?.id ?? null), {});
  const t = useTranslations("admin.wednesday");
  const tc = useTranslations("admin.common");
  const form = useRef<HTMLFormElement>(null);
  const ajout = !pick;
  useEffect(() => {
    if (!attendu) return;
    attendu = false;
    allerAuFormulaire();
  }, []);
  useEffect(() => {
    if (!state.ok || !state.message) return;
    toast.success(state.message);
    if (ajout) form.current?.reset();
  }, [state, ajout]);
  const e = state.fieldErrors ?? {};
  // Un produit retiré de la vente depuis n'est plus dans la liste : il faut en choisir un autre.
  const productId = products.some((p) => p.id === pick?.productId) ? pick?.productId : "";
  return (
    <Volet fond="rose" id={FORMULAIRE} titre={pick ? t("editTitle", { date: pick.jour }) : t("newTitle")} className="scroll-mt-20 [--muted-foreground:#3f3f3f] lg:scroll-mt-5">
      <Form ref={form} action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5">
        <BigField label={t("form.date")} name="date" type="date" defaultValue={pick?.date ?? nextDate} error={e.date} required hint={t("form.dateHint")} />
        <BigField as="select" label={t("form.product")} name="productId" defaultValue={productId} error={e.productId} required hint={t("form.productHint")}>
          <option value="">{t("form.productNone")}</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </BigField>
        <BigField label={t("form.title")} name="title" defaultValue={pick?.title} error={e.title} maxLength={titleMax} autoComplete="off" hint={t("form.titleHint", { max: titleMax })} />
        <BigField label={t("form.titleEn")} name="titleEn" lang="en" defaultValue={pick?.titleEn} error={e.titleEn} maxLength={titleMax} autoComplete="off" />
        <BigField label={t("form.titleMg")} name="titleMg" lang="mg" defaultValue={pick?.titleMg} error={e.titleMg} maxLength={titleMax} autoComplete="off" />
        <FormAlert state={{ error: state.error }} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton size="xl" className="px-5.5 text-base font-semibold">
            {pick ? t("form.save") : t("form.create")}
          </SubmitButton>
          {pick && (
            <Link href="/admin/wednesday" scroll={false} className={cn(boutonBord, "px-5.5")}>
              {tc("cancel")}
            </Link>
          )}
        </div>
        {pick && (
          <Supprimer action={deleteWednesday.bind(null, pick.id)} titre={t("confirmTitle", { date: pick.jour })} description={t("confirmDescription")} redirectTo="/admin/wednesday">
            {t("delete")}
          </Supprimer>
        )}
      </Form>
    </Volet>
  );
}
