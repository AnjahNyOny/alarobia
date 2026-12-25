"use client";

import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cocherObjet } from "@/actions/admin/atelier";
import { annulerCommande, avancerCommande, envoyerCommande, noterSuivi } from "@/actions/admin/orders";
import { Form, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/form";
import { cn } from "@/lib/utils";
import { ConfirmAction } from "./actions";
import { boutonBord, boutonNoir, lienTexte } from "./kit";
import { BigField } from "./product/fields";

const ETAT = "commande-etat";

/** Titre du panneau de l'action en cours : il reçoit le focus quand la commande change d'état, et dit le nouveau. */
export function TitreEtat({ children }: { children: React.ReactNode }) {
  return (
    <h2 id={ETAT} tabIndex={-1} className="display mb-3.5 rounded-sm text-[2.125rem] wrap-break-word">
      {children}
    </h2>
  );
}

const LOOK = { noir: cn(boutonNoir, "w-full px-4"), bord: cn(boutonBord, "w-full px-4"), lien: cn(lienTexte, "text-left") };
const boutonGris = "cursor-pointer disabled:cursor-default disabled:bg-[#e4e4e4] disabled:text-[#666] disabled:opacity-100";

/** Une fois l'action réussie et la page à jour, le bouton a souvent disparu : le focus va au titre du panneau. */
function useFocusEtat(reussiRef: React.RefObject<boolean>, pending: boolean) {
  useEffect(() => {
    const focus = () => {
      if (!reussiRef.current) return;
      reussiRef.current = false;
      requestAnimationFrame(() => document.getElementById(ETAT)?.focus());
    };
    if (!pending) focus();
    return focus;
  }, [reussiRef, pending]);
}

/** Bouton qui agit tout de suite. Rien n'est irréversible ici : chaque état propose de revenir au précédent. */
export function Geste({ action, look = "noir", disabled, className, children }: { action: () => Promise<FormState>; look?: keyof typeof LOOK; disabled?: boolean; className?: string; children: React.ReactNode }) {
  const [pending, start] = useTransition();
  const reussiRef = useRef(false);
  useFocusEtat(reussiRef, pending);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-disabled={pending || undefined}
      onClick={() => {
        if (pending) return;
        start(async () => {
          const res = await action();
          if (res.error) toast.error(res.error);
          else reussiRef.current = true;
        });
      }}
      className={cn(LOOK[look], look === "noir" && boutonGris, "aria-disabled:opacity-60", className)}
    >
      {pending && look !== "lien" && <Loader2 className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** Pas en avant ou en arrière d'une commande, sans rien à saisir. */
export function Avancer({ id, geste, ...props }: { id: string; geste: Parameters<typeof avancerCommande>[1] } & Omit<React.ComponentProps<typeof Geste>, "action">) {
  return <Geste {...props} action={() => avancerCommande(id, geste)} />;
}

/** « C'est fait » sur un objet. `prete` : la commande est validée, décocher retire la validation. */
export function Fait({ id, fait: recu, prete, objet, nom }: { id: string; fait: boolean; prete: boolean; objet: string; nom: string }) {
  const t = useTranslations("admin.make");
  const to = useTranslations("admin.order.fabriquer");
  const [fait, montrer] = useOptimistic(recu);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={fait}
      aria-label={t("objetDe", { texte: t(fait ? "fabrique" : "fait"), objet, nom })}
      onClick={() => {
        if (pending) return;
        start(async () => {
          montrer(!fait);
          const res = await cocherObjet(id, !fait);
          if (res.error) toast.error(res.error);
          else if (fait && prete) toast(to("decochee"));
        });
      }}
      className={cn(boutonBord, "h-11.5 cursor-pointer gap-1.5 px-4.5", fait && "border-[#0a6b44] bg-[#0a6b44] bg-clip-border text-white hover:bg-[#075234] hover:text-white")}
    >
      {fait && <Check className="size-4.5" strokeWidth={3} aria-hidden />}
      {t(fait ? "fabrique" : "fait")}
    </button>
  );
}

/** « Pas reçu » : ouvre le message à envoyer (`children`), déjà écrit. */
export function PasRecu({ nom, children }: { nom: string; children: React.ReactNode }) {
  const t = useTranslations("admin.order.verifier");
  const [ouvert, setOuvert] = useState(false);
  const titre = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (ouvert) titre.current?.focus();
  }, [ouvert]);
  if (!ouvert)
    return (
      <button type="button" onClick={() => setOuvert(true)} className={cn(LOOK.bord, "mt-2 cursor-pointer")}>
        {t("pasRecu")}
      </button>
    );
  return (
    <div className="mt-3.5 rounded-[1.625rem] bg-white px-5 py-4 text-base leading-snug">
      <p ref={titre} tabIndex={-1} className="font-bold wrap-anywhere">
        {t("demander", { nom })}
      </p>
      {children}
    </div>
  );
}

function FormSuivi({ action, suivi, aide, children }: { action: (etat: FormState, data: FormData) => Promise<FormState>; suivi: string | null; aide: string; children: string }) {
  const t = useTranslations("admin.order.emballer");
  const reussiRef = useRef(false);
  const [state, envoyer, pending] = useActionState(async (avant: FormState, data: FormData) => {
    const res = await action(avant, data);
    reussiRef.current = res.ok === true;
    return res;
  }, {});
  useFocusEtat(reussiRef, pending);
  useEffect(() => {
    if (state.message) toast.success(state.message);
    if (state.error) toast.error(state.error);
  }, [state]);
  return (
    <Form action={envoyer} className="grid grid-cols-[minmax(0,1fr)] gap-3.5 [&_p]:text-foreground">
      <BigField label={t("suivi")} name="trackingNumber" defaultValue={suivi ?? ""} placeholder={t("facultatif")} autoComplete="off" maxLength={60} hint={aide} error={state.fieldErrors?.trackingNumber} />
      <SubmitButton size="xl" className="w-full text-base font-semibold">
        {children}
      </SubmitButton>
    </Form>
  );
}

/** « Le livreur est passé », avec le numéro de suivi s'il en a donné un. */
export function Envoyer({ id, suivi, aide }: { id: string; suivi: string | null; aide: string }) {
  const t = useTranslations("admin.order.emballer");
  return (
    <FormSuivi action={envoyerCommande.bind(null, id)} suivi={suivi} aide={aide}>
      {t("parti")}
    </FormSuivi>
  );
}

/** Numéro de suivi arrivé après le départ du colis, ou à corriger. */
export function NoterSuivi({ id, suivi, aide }: { id: string; suivi: string | null; aide: string }) {
  const t = useTranslations("admin.order.route");
  return (
    <details className="mt-4">
      <summary className={cn(lienTexte, "wrap-anywhere")}>{suivi ? t("suiviNumero", { numero: suivi }) : t("ajouterSuivi")}</summary>
      <div className="mt-2.5">
        <FormSuivi action={noterSuivi.bind(null, id)} suivi={suivi} aide={aide}>
          {t("enregistrer")}
        </FormSuivi>
      </div>
    </details>
  );
}

/** Annulation, ou retour d'un colis déjà parti : toujours une confirmation, avec ce qu'il advient du stock et de l'argent. */
export function Annuler({ id, geste, stock, rembourser }: { id: string; geste: "annuler" | "retour"; stock: string; /** Phrase sur l'argent à rendre, si le vendeur l'a reçu. */ rembourser: string | null }) {
  const t = useTranslations("admin.order");
  const retour = geste === "retour";
  return (
    <ConfirmAction
      action={() => annulerCommande(id, geste)}
      title={t(retour ? "retour.titre" : "annuler.titre")}
      description={
        <>
          <span className="block">
            {stock} {t("annuler.definitif")}
          </span>
          {rembourser && <span className="mt-2 block font-semibold text-foreground">{rembourser}</span>}
        </>
      }
      confirmLabel={t(retour ? "retour.lien" : "annuler.bouton")}
      cancelLabel={t(retour ? "retour.garder" : "annuler.garder")}
      variant="link"
      size="xl"
      focusAfter={ETAT}
      className={cn("h-11 w-fit border-0 px-0 font-semibold text-foreground underline decoration-[1.5px] hover:decoration-[3px]", retour ? "text-base" : "text-[1.0625rem]")}
    >
      {t(retour ? "retour.lien" : "annuler.bouton")}
    </ConfirmAction>
  );
}
