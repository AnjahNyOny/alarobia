"use client";

import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { centsToInput } from "@/lib/format";

/** Champ de la fiche produit : trait noir, forme de pilule. Le focus vient de l'anneau commun (globals.css). */
export const control =
  "block w-full min-w-0 scroll-my-24 border-2 border-foreground bg-white text-[1.0625rem] font-medium placeholder:font-normal placeholder:text-muted-foreground aria-invalid:border-destructive disabled:border-input disabled:bg-muted disabled:text-muted-foreground";
const pill = "h-12.5 rounded-full px-5.5";
/** Petit champ centré : une mesure, un nombre. */
export const smallControl = cn(control, "h-11 rounded-full px-2 text-center font-semibold");

export const hintText = "text-[0.9375rem] leading-snug text-muted-foreground";
export const errorText = "text-[0.9375rem] leading-snug font-medium text-destructive";

/** Montant enregistré, avec ses milliers séparés comme on les écrit : « 25 000 ». */
export const moneyInput = (cents: number | null | undefined) => centsToInput(cents).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** Donne le focus à un élément que le prochain affichage va créer (ligne ajoutée ou rétablie). */
export const focusSoon = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());

type BigFieldProps = { label: string; name: string; error?: string; hint?: string; as?: "input" | "textarea" | "select"; className?: string } & Omit<
  React.ComponentProps<"input"> & React.ComponentProps<"textarea"> & React.ComponentProps<"select">,
  "className" | "ref"
>;

/** Champ complet : étiquette visible, aide ou erreur reliée par aria-describedby. */
export function BigField({ label, name, error, hint, as = "input", className, ...props }: BigFieldProps) {
  const id = useId();
  const shared = { id, name, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-note` : undefined, ...props };
  return (
    <div className={cn("grid min-w-0 content-start gap-2", className)}>
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      {as === "textarea" ? (
        <textarea {...shared} className={cn(control, "rounded-[1.6rem] px-5 py-3.5 leading-[1.4]")} />
      ) : as === "select" ? (
        <span className="relative block">
          <select {...shared} className={cn(control, pill, "appearance-none truncate pr-12")} />
          <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4.5 size-6 -translate-y-1/2" strokeWidth={2.4} />
        </span>
      ) : (
        <input {...shared} className={cn(control, pill)} />
      )}
      {(error || hint) && (
        <p id={`${id}-note`} className={error ? errorText : hintText}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

/** Rail d'un interrupteur de formulaire (case à cocher `role="switch"`), 44 px sous le doigt. */
export const switchControl =
  "relative h-8.5 w-14.5 shrink-0 cursor-pointer scroll-my-24 appearance-none rounded-full bg-[#767676] transition-colors before:absolute before:top-1 before:left-1 before:size-6.5 before:rounded-full before:bg-white before:transition-transform after:absolute after:-inset-1.5 checked:bg-vert checked:before:translate-x-6 aria-invalid:ring-2 aria-invalid:ring-destructive aria-invalid:ring-offset-2 forced-colors:appearance-auto";

type ToggleProps = { title: string; note: string; error?: string; className?: string; id?: string } & Omit<React.ComponentProps<"input">, "type" | "role" | "title" | "className" | "id">;

/**
 * Interrupteur : une vraie case à cocher, donc envoyée avec le formulaire. Son nom est le titre, la phrase qui suit est
 * sa description. `side` place le rail à gauche (techniques) ou à droite (publication).
 */
export function Toggle({ title, note, error, className, side = "left", id: given, ...props }: ToggleProps & { side?: "left" | "right" }) {
  const own = useId();
  const id = given ?? own;
  return (
    <div className={className}>
      <label className={cn("flex cursor-pointer items-center gap-3.5 text-[1.0625rem] leading-snug", side === "right" && "flex-row-reverse justify-between")}>
        <input
          {...props}
          type="checkbox"
          role="switch"
          aria-labelledby={`${id}-title`}
          aria-describedby={error ? `${id}-error` : `${id}-note`}
          aria-invalid={error ? true : undefined}
          className={switchControl}
        />
        <span className="min-w-0">
          <span id={`${id}-title`} className="block text-[1.1875rem] font-bold">
            {title}
          </span>
          <span id={`${id}-note`}>{note}</span>
        </span>
      </label>
      {error && (
        <p id={`${id}-error`} className={cn(errorText, "mt-2")}>
          {error}
        </p>
      )}
    </div>
  );
}

export function SectionTitle({ children, note, id }: { children: React.ReactNode; note?: string; id?: string }) {
  return (
    <div className="mb-5">
      <h2 id={id} tabIndex={-1} className="display text-4xl lg:text-[2.75rem]">
        {children}
      </h2>
      {note && <p className="mt-2.5 max-w-[35rem] text-[1.0625rem] leading-snug">{note}</p>}
    </div>
  );
}
