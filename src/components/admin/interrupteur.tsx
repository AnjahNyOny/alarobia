"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { FormState } from "@/lib/form";
import type { ActionResult } from "@/lib/corbeille";
import { cn } from "@/lib/utils";
import { retablir } from "@/actions/admin/corbeille";
import { ConfirmAction } from "./actions";

export const rail =
  "relative h-8.5 w-14.5 shrink-0 cursor-pointer rounded-full bg-[#767676] transition-colors before:absolute before:top-1 before:left-1 before:size-6.5 before:rounded-full before:bg-white before:transition-transform after:absolute after:-inset-1.5 aria-checked:bg-vert aria-checked:before:translate-x-6 aria-disabled:opacity-60";

/** Interrupteur qui agit tout de suite (hors formulaire). `label` : nom accessible ; `texte` : mot affiché à côté, selon l'état. */
export function Interrupteur({ checked, action, label, textes, className }: { checked: boolean; action: (next: boolean) => Promise<FormState | void>; label: string; textes?: { on: string; off: string }; className?: string }) {
  const [pending, start] = useTransition();
  const [on, setOn] = useOptimistic(checked);
  return (
    <span className={cn("inline-flex items-center gap-3 font-semibold", className)}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        aria-disabled={pending || undefined}
        className={rail}
        onClick={() => {
          if (pending) return;
          start(async () => {
            setOn(!on);
            const res = await action(!on);
            if (res?.error) toast.error(res.error);
          });
        }}
      />
      {textes && <span aria-hidden>{on ? textes.on : textes.off}</span>}
    </span>
  );
}

/** Suppression avec confirmation, puis « Rétablir » pendant dix secondes. L'action rend le jeton de la corbeille (src/lib/corbeille.ts). `confirmLabel` : bouton de la confirmation, « Supprimer » par défaut. */
export function Supprimer({ action, titre, description, label, confirmLabel, children, redirectTo, className }: { action: () => Promise<ActionResult>; titre: string; description?: React.ReactNode; label?: string; confirmLabel?: string; children?: React.ReactNode; redirectTo?: string; className?: string }) {
  const t = useTranslations("admin.common");
  const router = useRouter();
  return (
    <ConfirmAction
      action={async () => {
        const res = await action();
        if (!res.ok || !res.jeton) return res;
        const jeton = res.jeton;
        toast.success(res.message ?? t("done"), {
          duration: 10_000,
          action: {
            label: t("restore"),
            onClick: async () => {
              const back = await retablir(jeton);
              if (back.error) toast.error(back.error);
              else {
                toast.success(back.message);
                router.refresh();
              }
            },
          },
        });
        return { ...res, silent: true };
      }}
      title={titre}
      description={description ?? ""}
      confirmLabel={confirmLabel}
      cancelLabel={t("keep")}
      redirectTo={redirectTo}
      variant="link"
      size="xl"
      ariaLabel={label}
      className={cn("h-11 w-fit px-0 text-base font-semibold text-foreground underline decoration-[1.5px]", className)}
    >
      {children ?? t("delete")}
    </ConfirmAction>
  );
}
