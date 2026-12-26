"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { deleteCategory, moveCategory, saveCategory } from "@/actions/admin/categories";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { CATEGORY_FIELDS, untranslatedFields } from "@/lib/localize";
import { cn } from "@/lib/utils";
import { Supprimer } from "./interrupteur";
import { boutonBord, lienTexte } from "./kit";
import { FrenchReference, LanguageTabs } from "./language-tabs";
import { BigField } from "./product/fields";

const FORMULAIRE = "formulaire";
const PAGE = "/admin/categories";
/** Le lien « Modifier » d'un rayon : « Annuler » lui rend le focus. */
const lienDe = (id: string) => `modifier-${id}`;

// Un lien vient de demander le formulaire d'un autre rayon : celui-ci prend le focus en s'affichant.
let attendu = false;

/** Amène le formulaire à l'écran s'il n'y est pas (au téléphone, il est sous la liste) et place le focus sur le premier champ. */
function montrerFormulaire() {
  const volet = document.getElementById(FORMULAIRE);
  if (!volet) return;
  const { top } = volet.getBoundingClientRect();
  if (top < 0 || top > window.innerHeight / 2) volet.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  volet.querySelector<HTMLElement>("[data-locale-panel]:not([hidden]) input")?.focus({ preventScroll: true });
}

/** Lien vers le formulaire d'un rayon, ou vers l'ajout (`id` nul). */
export function VersFormulaire({ id, ...props }: { id: string | null } & Omit<React.ComponentProps<typeof Link>, "href" | "id">) {
  return (
    <Link
      {...props}
      id={id ? lienDe(id) : undefined}
      href={id ? `${PAGE}?edit=${id}#${FORMULAIRE}` : `${PAGE}#${FORMULAIRE}`}
      scroll={false}
      onClick={() => {
        if (document.getElementById(FORMULAIRE)?.dataset.rayon === (id ?? "")) montrerFormulaire();
        else attendu = true;
      }}
    />
  );
}

/** Flèches d'un rayon. Les boutons gardent le focus quand la ligne change de place, et la nouvelle place est annoncée. */
export function Deplacer({ id, name, position, total, className }: { id: string; name: string; position: number; total: number; className?: string }) {
  const t = useTranslations("admin.categories");
  const [pending, start] = useTransition();
  const [bouge, setBouge] = useState(false);
  const boutons = useRef<Partial<Record<"up" | "down", HTMLButtonElement | null>>>({});
  const move = (direction: "up" | "down") => {
    if (pending || (direction === "up" ? position <= 1 : position >= total)) return;
    start(async () => {
      await moveCategory(id, direction);
      setBouge(true);
      requestAnimationFrame(() => boutons.current[direction]?.focus());
    });
  };
  const bouton = (direction: "up" | "down", label: string, bout: boolean, Icon: typeof ChevronUp) => (
    <button
      type="button"
      ref={(node) => {
        boutons.current[direction] = node;
      }}
      aria-label={label}
      aria-disabled={bout || pending || undefined}
      onClick={() => move(direction)}
      className={cn("grid size-11 place-items-center rounded-full", bout ? "cursor-default text-[#8a8a8a]" : "cursor-pointer hover:bg-muted")}
    >
      <Icon className="size-5" strokeWidth={2.4} aria-hidden />
    </button>
  );
  return (
    <div className={cn("flex", className)}>
      {bouton("up", t("moveUp", { name }), position <= 1, ChevronUp)}
      {bouton("down", t("moveDown", { name }), position >= total, ChevronDown)}
      <span role="status" className="sr-only">
        {bouge && !pending && t("moved", { name, position, total })}
      </span>
    </div>
  );
}

type Textes = { name: string; description: string };
export type Rayon = Textes & { id: string; products: number; translations: ({ locale: string } & Textes)[] };

/** Ajout d'un rayon, ou modification de `rayon`. À monter avec une `key` par rayon. */
export function FormulaireRayon({ rayon }: { rayon?: Rayon }) {
  const [state, action] = useActionState(saveCategory.bind(null, rayon?.id ?? null), {});
  const t = useTranslations("admin.category");
  const tl = useTranslations("admin.languages");
  const tc = useTranslations("admin.categories");
  const textes = (source?: Partial<Textes>): Textes => ({ name: source?.name ?? "", description: source?.description ?? "" });
  const depart = (): Record<Locale, Textes> => ({
    fr: textes(rayon),
    en: textes(rayon?.translations.find((tr) => tr.locale === "en")),
    mg: textes(rayon?.translations.find((tr) => tr.locale === "mg")),
  });
  const [texts, setTexts] = useState(depart);

  useEffect(() => {
    if (!attendu) return;
    attendu = false;
    montrerFormulaire();
  }, []);

  // Un rayon modifié reste ouvert ; après un ajout, le formulaire se vide pour le suivant.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok && !rayon) setTexts(depart());
  }
  useEffect(() => {
    if (state.ok) toast.success(state.message);
  }, [state]);

  const e = state.fieldErrors ?? {};
  const fieldName = (field: keyof Textes, locale: Locale) => (locale === "fr" ? field : `${field}_${locale}`);
  const bind = (field: keyof Textes, locale: Locale) => ({
    name: fieldName(field, locale),
    value: texts[locale][field],
    error: e[fieldName(field, locale)],
    onChange: (ev: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { value } = ev.currentTarget;
      setTexts((prev) => ({ ...prev, [locale]: { ...prev[locale], [field]: value } }));
    },
  });
  const panel = (locale: Locale) => (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4.5">
      <BigField label={t(`nameIn.${locale}`)} lang={locale} required={locale === "fr"} maxLength={60} {...bind("name", locale)} />
      {locale !== "fr" && <FrenchReference text={texts.fr.name} />}
      <BigField as="textarea" rows={2} label={t(`descriptionIn.${locale}`)} lang={locale} maxLength={300} hint={locale === "fr" ? t("descriptionHint") : tl("fallbackNote")} {...bind("description", locale)} />
      {locale !== "fr" && <FrenchReference text={texts.fr.description} />}
    </div>
  );
  const hasError = (locale: Locale) => CATEGORY_FIELDS.some((f) => e[fieldName(f, locale)]);
  const missing = (locale: Locale) => untranslatedFields(texts.fr, texts[locale], CATEGORY_FIELDS).length;
  return (
    <>
      <Form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-4.5">
        <LanguageTabs court response={state} missing={{ en: missing("en"), mg: missing("mg") }} errors={{ fr: hasError("fr"), en: hasError("en"), mg: hasError("mg") }} panels={{ fr: panel("fr"), en: panel("en"), mg: panel("mg") }} />
        {state.error && !state.fieldErrors && <FormAlert state={state} />}
        <div className="flex flex-wrap gap-2">
          <SubmitButton size="xl" className="px-5.5 text-base font-semibold">
            {rayon ? t("save") : t("create")}
          </SubmitButton>
          {rayon && (
            <Link href={PAGE} scroll={false} onClick={() => document.getElementById(lienDe(rayon.id))?.focus()} className={cn(boutonBord, "px-5.5")}>
              {t("cancel")}
            </Link>
          )}
        </div>
      </Form>
      {rayon &&
        (rayon.products > 0 ? (
          // Dit avant le clic : un rayon qui contient des produits ne se supprime pas.
          <div className="mt-5 text-[0.9375rem] leading-snug">
            <p>{t("notEmpty", { count: rayon.products })}</p>
            <Link href={`/admin/products?category=${rayon.id}`} className={cn(lienTexte, "text-base")}>
              {t("seeProducts")}
            </Link>
          </div>
        ) : (
          <Supprimer action={deleteCategory.bind(null, rayon.id)} titre={tc("confirmTitle", { name: rayon.name })} redirectTo={PAGE} className="mt-4">
            {t("delete")}
          </Supprimer>
        ))}
    </>
  );
}
