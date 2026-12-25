"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { requestPasswordReset, resetPassword } from "@/actions/password";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";
import { envoyer } from "@/components/store/auth-forms";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const grille = "grid grid-cols-[minmax(0,1fr)] gap-4.5 lg:gap-6";

/** Adresse à laquelle envoyer le lien. La saisie reste après l'envoi : une adresse mal tapée se corrige sur place. */
export function ForgotForm() {
  const t = useTranslations("auth");
  const [state, action] = useActionState(requestPasswordReset, {});
  return (
    <Form action={action} className={grille}>
      <Field taille="grande" label={t("email")} name="email" type="email" autoComplete="email" error={state.fieldErrors?.email} required />
      <FormAlert state={state} />
      <SubmitButton size="2xl" className={envoyer}>
        {t("sendLink")}
      </SubmitButton>
    </Form>
  );
}

/**
 * Nouveau mot de passe. Le jeton est lu derrière le # puis retiré de la barre d'adresse et de l'historique ; il ne part que
 * dans le corps de l'envoi. `invalid` : message d'un lien sans jeton, le même que celui d'un lien refusé.
 */
export function ResetForm({ invalid }: { invalid: string }) {
  // `token` : `null` pas encore lu, "" page ouverte sans jeton. `essai` : numéro du lien, un nouveau repart d'un formulaire neuf.
  const [lien, setLien] = useState<{ token: string | null; essai: number }>({ token: null, essai: 0 });
  useEffect(() => {
    const read = () => {
      const found = window.location.hash.slice(1);
      setLien((lu) => {
        if (lu.token === null) return { token: found, essai: 0 };
        return found ? { token: found, essai: lu.essai + 1 } : lu;
      });
      if (found) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    };
    read();
    // Un second lien collé dans le même onglet ne recharge pas la page.
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return <NewPassword key={lien.essai} token={lien.token} invalid={invalid} />;
}

function NewPassword({ token, invalid }: { token: string | null; invalid: string }) {
  const t = useTranslations("auth");
  const ta = useTranslations("account");
  const [state, action] = useActionState(resetPassword, {});
  const expired = token === "" || state.expired;
  return (
    <Form action={action} className={grille}>
      {expired ? (
        <>
          <FormAlert state={{ error: state.error ?? invalid }} />
          <Link href="/password/forgot" className={cn(buttonVariants({ size: "2xl" }), envoyer)}>
            {t("newLink")}
          </Link>
        </>
      ) : (
        <>
          <input type="hidden" name="token" value={token ?? ""} />
          <Field taille="grande" label={ta("newPassword")} name="password" type="password" autoComplete="new-password" error={state.fieldErrors?.password} hint={t("passwordHint")} required minLength={8} />
          <FormAlert state={state} />
          {/* Tant que le jeton n'est pas lu (JavaScript en chemin), rien ne peut partir sans lui. */}
          <fieldset disabled={token === null} className="contents">
            <SubmitButton size="2xl" className={envoyer}>
              {ta("changePassword")}
            </SubmitButton>
          </fieldset>
        </>
      )}
    </Form>
  );
}
