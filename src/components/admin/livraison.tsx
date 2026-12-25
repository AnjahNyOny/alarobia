"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { deleteZone, moveZone, saveFreeShipping, saveZone, setZoneActive } from "@/actions/admin/shipping";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { currencyLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Interrupteur, Supprimer } from "./interrupteur";
import { boutonBord, Volet } from "./kit";
import { BigField, moneyInput } from "./product/fields";

const FORMULAIRE = "zone";

/** Gris et rouge du site, assombris pour rester lisibles (4,5:1) sur le jaune et le lilas. */
const SUR_COULEUR = "[--destructive:#7a1610] [--muted-foreground:#3f3f3f]";

/** Amène au formulaire et place le focus sur son premier champ ; au téléphone, il est sous la liste. */
function allerAuFormulaire() {
  const volet = document.getElementById(FORMULAIRE);
  const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  volet?.querySelector<HTMLInputElement>("input[name=name]")?.focus({ preventScroll: true });
  volet?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "start" });
}

/** Un lien vers le formulaire vient d'être suivi : le prochain formulaire affiché prend le focus. */
let attendu = false;

/** « Modifier » d'une ligne, « Ajouter une zone » de la bande : `edit` absent, c'est l'ajout. */
export function LienZone({ edit, actuel, label, className, children }: { edit?: string; actuel?: string; label?: string; className?: string; children: React.ReactNode }) {
  return (
    <Link
      href={edit ? `/admin/shipping?edit=${edit}` : "/admin/shipping"}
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

/** Flèches d'ordre. Au bord de la liste, elles restent focalisables mais n'agissent plus. */
export function Fleches({ id, name, place, count, className }: { id: string; name: string; place: number; count: number; className?: string }) {
  const t = useTranslations("admin.shipping");
  const [pending, start] = useTransition();
  const [bouge, setBouge] = useState(false);
  const clique = useRef<HTMLButtonElement>(null);
  // Une ligne qui change de place peut perdre le focus : on le rend à la flèche, pour continuer d'un même geste.
  useEffect(() => {
    if (pending || !clique.current) return;
    if (document.activeElement === document.body) clique.current.focus();
    clique.current = null;
  }, [pending]);
  const fleche = (sens: "up" | "down", auBord: boolean) => (
    <button
      type="button"
      aria-label={t(sens, { name })}
      aria-disabled={auBord || undefined}
      className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted aria-disabled:cursor-default aria-disabled:text-input/60 aria-disabled:hover:bg-transparent"
      onClick={(ev) => {
        if (auBord || pending) return;
        clique.current = ev.currentTarget;
        setBouge(true);
        start(async () => {
          const res = await moveZone(id, sens);
          if (res.error) toast.error(res.error);
        });
      }}
    >
      {sens === "up" ? <ChevronUp className="size-5" strokeWidth={2.4} aria-hidden /> : <ChevronDown className="size-5" strokeWidth={2.4} aria-hidden />}
    </button>
  );
  return (
    <div className={cn("flex", className)}>
      {fleche("up", place === 1)}
      {fleche("down", place === count)}
      <span role="status" className="sr-only">
        {bouge && !pending && t("moved", { name, place, count })}
      </span>
    </div>
  );
}

export function OuvrirZone({ id, name, active }: { id: string; name: string; active: boolean }) {
  const t = useTranslations("admin.shipping");
  return <Interrupteur checked={active} action={setZoneActive.bind(null, id)} label={t("open", { name })} />;
}

/** Seuil proposé quand la livraison offerte est allumée sans valeur connue : 150 000 Ar. */
const SEUIL_PROPOSE = 15_000_000;

export function LivraisonOfferte({ seuilCents, currency }: { seuilCents: number; currency: string }) {
  const t = useTranslations("admin.shipping");
  const enregistre = moneyInput(seuilCents);
  const [montant, setMontant] = useState(seuilCents > 0 ? enregistre : moneyInput(SEUIL_PROPOSE));
  const [state, action] = useActionState(saveFreeShipping, {});
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  const nu = (texte: string) => texte.replace(/\s/g, "");
  return (
    <Volet fond="jaune" className={SUR_COULEUR}>
      <div className="flex items-center justify-between gap-3.5">
        <h2 className="display min-w-0 text-[2.125rem] leading-[0.95] wrap-anywhere">{t("freeTitle")}</h2>
        <Interrupteur
          checked={seuilCents > 0}
          label={t("freeTitle")}
          action={(allumer) => {
            const data = new FormData();
            data.set("threshold", montant);
            if (allumer) data.set("open", "on");
            return saveFreeShipping({}, data);
          }}
        />
      </div>
      {seuilCents > 0 && (
        <Form action={action} className="mt-4 grid justify-items-start gap-4">
          <input type="hidden" name="open" value="on" />
          <BigField className="w-full" label={t("freeFrom", { currency: currencyLabel(currency) })} name="threshold" inputMode="decimal" autoComplete="off" value={montant} onChange={(ev: { target: { value: string } }) => setMontant(ev.target.value)} error={state.fieldErrors?.threshold} hint={t("freeHint")} />
          {nu(montant) !== nu(enregistre) && (
            <SubmitButton size="xl" className="text-base font-semibold">
              {t("form.save")}
            </SubmitButton>
          )}
        </Form>
      )}
    </Volet>
  );
}

export type Zone = { id: string; name: string; nameEn: string; nameMg: string; priceCents: number; minDays: number; maxDays: number };

/** Ajout, ou modification de la zone de l'adresse (`?edit=`). À monter avec `key={zone?.id ?? "nouvelle"}`. */
export function FormulaireZone({ zone, currency }: { zone?: Zone; currency: string }) {
  const t = useTranslations("admin.shipping");
  const form = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(saveZone.bind(null, zone?.id ?? null), {});
  const ajout = !zone;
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
  const deux = "grid grid-cols-2 gap-3 *:min-w-0 [&_input]:px-4.5";
  const nombre = { inputMode: "numeric", autoComplete: "off", maxLength: 2, required: true } as const;
  return (
    <Volet fond="lilas" id={FORMULAIRE} titre={zone ? t("editTitle", { name: zone.name }) : t("newTitle")} className={cn(SUR_COULEUR, "scroll-mt-20 lg:scroll-mt-5")}>
      <Form ref={form} action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5">
        <BigField label={t("form.name")} name="name" defaultValue={zone?.name} error={e.name} maxLength={60} autoComplete="off" required />
        <div className={cn(deux, "max-[359px]:grid-cols-1 max-[359px]:gap-4.5")}>
          <BigField label={t("form.nameEn")} name="nameEn" lang="en" defaultValue={zone?.nameEn} error={e.nameEn} maxLength={60} autoComplete="off" />
          <BigField label={t("form.nameMg")} name="nameMg" lang="mg" defaultValue={zone?.nameMg} error={e.nameMg} maxLength={60} autoComplete="off" />
        </div>
        <BigField label={t("form.price", { currency: currencyLabel(currency) })} name="price" inputMode="decimal" autoComplete="off" defaultValue={moneyInput(zone?.priceCents)} error={e.price} hint={t("form.priceHint")} required />
        <div className={deux}>
          <BigField label={t("form.minDays")} name="minDays" defaultValue={zone?.minDays} error={e.minDays} {...nombre} />
          <BigField label={t("form.maxDays")} name="maxDays" defaultValue={zone?.maxDays} error={e.maxDays} {...nombre} />
        </div>
        <p className="-mt-1.5 text-[0.9375rem] leading-[1.45]">{t("form.daysHint")}</p>
        <FormAlert state={{ error: state.error }} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton size="xl" className="px-5.5 text-base font-semibold">
            {zone ? t("form.save") : t("form.create")}
          </SubmitButton>
          {zone && (
            <Link href="/admin/shipping" scroll={false} className={cn(boutonBord, "px-5.5")}>
              {t("form.cancel")}
            </Link>
          )}
        </div>
        {zone && (
          <Supprimer action={deleteZone.bind(null, zone.id)} titre={t("confirmTitle", { name: zone.name })} description={t("confirmDescription")} redirectTo="/admin/shipping">
            {t("delete")}
          </Supprimer>
        )}
      </Form>
    </Volet>
  );
}
