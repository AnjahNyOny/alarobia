"use client";

import { createContext, useContext, useEffect, useId, useRef, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type FieldProps = {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  /** `true` affiche « facultatif » ; une chaîne remplace ce mot (texte traduit). */
  optional?: boolean | string;
  className?: string;
  as?: "input" | "textarea" | "select";
  /** `grande` : champs des pages colorées de la boutique (54 px de haut, bord noir de 2 px). Les autres gardent la taille normale. */
  taille?: "normale" | "grande";
  children?: React.ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className">;

const control =
  "w-full rounded-lg border border-input bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:opacity-60";

// Sans `outline-none` : l'anneau de focus du site (globals.css) reste visible sur un fond de couleur.
const grand =
  "w-full min-w-0 rounded-[27px] border-2 border-foreground bg-white px-5.5 text-[1.0625rem] font-medium text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive disabled:border-input disabled:bg-muted disabled:text-muted-foreground";

/** Champ de formulaire complet : libellé visible, aide, erreur reliée par aria-describedby. */
export function Field({ label, name, error, hint, optional, className, as = "input", taille = "normale", children, ...props }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const shared = { id, name, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy };
  const grande = taille === "grande";
  return (
    <div className={cn("grid content-start", grande ? "grid-cols-[minmax(0,1fr)] gap-2" : "gap-1.5", className)}>
      <label htmlFor={id} className={grande ? "font-bold" : "text-sm font-medium"}>
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted-foreground">{optional === true ? "facultatif" : optional}</span>}
      </label>
      {as === "textarea" ? (
        <textarea {...shared} {...props} className={grande ? cn(grand, "min-h-24 py-3.5 leading-normal") : cn(control, "min-h-24 py-2.5 leading-relaxed")} />
      ) : as === "select" ? (
        <select {...shared} {...(props as React.SelectHTMLAttributes<HTMLSelectElement>)} className={cn("field-select", grande && cn(grand, "h-13.5 pr-11"))}>
          {children}
        </select>
      ) : (
        <input {...shared} {...props} className={grande ? cn(grand, "h-13.5") : cn(control, "h-10")} />
      )}
      {error ? (
        <p id={`${id}-error`} className={cn("text-destructive", grande ? "font-medium" : "text-sm")}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={grande ? "text-[0.9375rem]" : "text-[0.8125rem] text-muted-foreground"}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const PendingContext = createContext(false);

const DRAFT_SKIP = new Set(["password", "file", "hidden", "submit"]);

/**
 * Formulaire relié à une action serveur. Contrairement à <form action>, il ne vide pas les champs
 * après l'envoi : en cas d'erreur de validation, la saisie de l'utilisateur est conservée.
 * L'attribut action reste en place pour fonctionner avant le chargement du JavaScript.
 *
 * `draftKey` garde en plus la saisie dans l'onglet (sessionStorage) : elle survit à un changement
 * de langue ou à un rechargement. Les mots de passe ne sont jamais enregistrés.
 */
export function Form({
  action,
  children,
  draftKey,
  ref,
  ...props
}: Omit<React.ComponentProps<"form">, "action" | "onSubmit"> & { action: (formData: FormData) => void; draftKey?: string }) {
  const [pending, start] = useTransition();
  const inner = useRef<HTMLFormElement>(null);
  const sent = useRef(false);

  // Après une réponse en erreur, le focus va sur le premier champ refusé (visible : un onglet de langue fermé
  // ne le reçoit pas), sinon sur le message d'erreur général. Sans cela, il reste sur le bouton désactivé ou retombe sur la page.
  useEffect(() => {
    if (pending) {
      sent.current = true;
      return;
    }
    const form = inner.current;
    if (!sent.current || !form) return;
    sent.current = false;
    const candidates = [...form.querySelectorAll<HTMLElement>('[aria-invalid="true"]'), ...form.querySelectorAll<HTMLElement>('[role="alert"][tabindex="-1"]')];
    for (const el of candidates) {
      el.focus();
      if (document.activeElement === el) return;
    }
  }, [pending]);

  useEffect(() => {
    const form = inner.current;
    if (!draftKey || !form) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? "{}") as Record<string, string>;
      for (const [name, value] of Object.entries(saved)) {
        const field = form.elements.namedItem(name);
        if (field instanceof RadioNodeList) continue; // les choix exclusifs sont pilotés par React
        if (field instanceof HTMLSelectElement) field.value = value;
        // Une valeur déjà modifiée (ou préremplie différemment par le serveur après une erreur) n'est pas écrasée.
        else if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && !DRAFT_SKIP.has(field.type) && field.value === field.defaultValue) field.value = value;
      }
    } catch {
      // stockage indisponible (navigation privée) : on s'en passe
    }
  }, [draftKey]);

  const saveDraft = () => {
    const form = inner.current;
    if (!draftKey || !form) return;
    const draft: Record<string, string> = {};
    for (const field of Array.from(form.elements)) {
      if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) && field.name && !DRAFT_SKIP.has(field.type) && field.type !== "radio" && field.type !== "checkbox") draft[field.name] = field.value;
    }
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {}
  };

  return (
    <form
      {...props}
      ref={(node) => {
        inner.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      action={action}
      onInput={saveDraft}
      onSubmit={(e) => {
        e.preventDefault();
        // Le bouton reste focalisable pendant l'envoi (aria-disabled) : Entrée dans un champ ne doit pas renvoyer.
        if (pending) return;
        const data = new FormData(e.currentTarget);
        start(() => action(data));
      }}
    >
      <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
    </form>
  );
}

export function SubmitButton({
  children,
  className,
  size = "md",
  variant,
}: {
  children: React.ReactNode;
  className?: string;
  size?: React.ComponentProps<typeof Button>["size"];
  variant?: React.ComponentProps<typeof Button>["variant"];
}) {
  const status = useFormStatus();
  const pending = useContext(PendingContext) || status.pending;
  return (
    // focusableWhenDisabled : pendant l'envoi, le bouton garde le focus au lieu de le laisser retomber sur la page.
    <Button type="submit" size={size} variant={variant} disabled={pending} focusableWhenDisabled className={className}>
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

export function FormAlert({ state }: { state: { error?: string; ok?: boolean; message?: string } }) {
  if (state.error)
    return (
      // tabIndex -1 : <Form> y place le focus quand aucun champ n'est en cause.
      <p role="alert" tabIndex={-1} className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
        {state.error}
      </p>
    );
  if (state.ok && state.message)
    return (
      <p role="status" className="rounded-lg border border-success/25 bg-success/5 px-3 py-2.5 text-sm text-success">
        {state.message}
      </p>
    );
  return null;
}
