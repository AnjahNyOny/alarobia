"use client";

import { useActionState, useEffect, useRef } from "react";
import { login, register } from "@/actions/auth";
import { changePassword, updateAddress, updateProfile } from "@/actions/account";
import { useTranslations } from "next-intl";
import { lien } from "@/components/account/styles";
import { usePrenom } from "@/components/creations/prenom";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { AddressFields, type AddressDefaults } from "./address-fields";

export const envoyer = "mt-1 h-auto min-h-14.5 w-full py-2 whitespace-normal";

export function LoginForm({ next }: { next?: string }) {
  const t = useTranslations("auth");
  const [state, action] = useActionState(login, {});
  return (
    <Form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5 lg:gap-6">
      {next && <input type="hidden" name="next" value={next} />}
      <Field taille="grande" label={t("email")} name="email" type="email" autoComplete="email" required />
      <div className="grid gap-1">
        <Field taille="grande" label={t("password")} name="password" type="password" autoComplete="current-password" required />
        <Link href="/password/forgot" className={cn(lien, "justify-self-start")}>
          {t("forgot")}
        </Link>
      </div>
      <FormAlert state={state} />
      <SubmitButton size="2xl" className={envoyer}>
        {t("signIn")}
      </SubmitButton>
    </Form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const t = useTranslations("auth");
  const { ecrire } = usePrenom();
  const formulaire = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(register, {});
  const e = state.fieldErrors ?? {};

  // Prénom écrit avant l'arrivée du JavaScript, ou remis par le navigateur au retour sur la page.
  useEffect(() => {
    const champ = formulaire.current?.elements.namedItem("name");
    if (champ instanceof HTMLInputElement && champ.value) ecrire(champ.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, à l'arrivée
  }, []);

  return (
    <Form ref={formulaire} action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5 lg:gap-6">
      {next && <input type="hidden" name="next" value={next} />}
      <Field taille="grande" label={t("firstName")} name="name" autoComplete="given-name" error={e.name} required onChange={(event) => ecrire(event.currentTarget.value)} />
      <Field taille="grande" label={t("email")} name="email" type="email" autoComplete="email" error={e.email} required />
      <Field taille="grande" label={t("password")} name="password" type="password" autoComplete="new-password" error={e.password} hint={t("passwordHint")} required minLength={8} />
      <FormAlert state={state} />
      <SubmitButton size="2xl" className={envoyer}>
        {t("createAccount")}
      </SubmitButton>
    </Form>
  );
}

export function ProfileForm({ name, phone, email }: { name: string; phone: string | null; email: string }) {
  const t = useTranslations("account");
  const tu = useTranslations("auth");
  const ta = useTranslations("address");
  const [state, action] = useActionState(updateProfile, {});
  const e = state.fieldErrors ?? {};
  return (
    <Form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5">
      <Field taille="grande" label={tu("email")} name="email-display" defaultValue={email} disabled hint={t("emailHint")} />
      <Field taille="grande" label={tu("fullName")} name="name" autoComplete="name" defaultValue={name} error={e.name} required />
      <Field taille="grande" label={t("phone")} name="phone" type="tel" autoComplete="tel" defaultValue={phone ?? ""} error={e.phone} optional={ta("optional")} />
      <FormAlert state={state} />
      <div>
        <SubmitButton size="2xl" className="h-auto min-h-13.5 py-2 whitespace-normal max-sm:w-full">{t("save")}</SubmitButton>
      </div>
    </Form>
  );
}

export function AddressForm({ defaults }: { defaults: AddressDefaults }) {
  const t = useTranslations("address");
  const [state, action] = useActionState(updateAddress, {});
  return (
    <Form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5 sm:grid-cols-2">
      <AddressFields taille="grande" defaults={defaults} errors={state.fieldErrors ?? {}} />
      <div className="grid gap-3 sm:col-span-2">
        <FormAlert state={state} />
        <div>
          <SubmitButton size="2xl" className="h-auto min-h-13.5 py-2 whitespace-normal max-sm:w-full">{t("save")}</SubmitButton>
        </div>
      </div>
    </Form>
  );
}

export function PasswordForm() {
  const t = useTranslations("account");
  const tu = useTranslations("auth");
  const [state, action] = useActionState(changePassword, {});
  const e = state.fieldErrors ?? {};
  return (
    <Form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5" key={state.ok ? "done" : "form"}>
      <Field taille="grande" label={t("currentPassword")} name="current" type="password" autoComplete="current-password" error={e.current} required />
      <Field taille="grande" label={t("newPassword")} name="password" type="password" autoComplete="new-password" error={e.password} hint={tu("passwordHint")} required minLength={8} />
      <FormAlert state={state} />
      <div>
        <SubmitButton size="2xl" className="h-auto min-h-13.5 py-2 whitespace-normal max-sm:w-full">{t("changePassword")}</SubmitButton>
      </div>
    </Form>
  );
}
