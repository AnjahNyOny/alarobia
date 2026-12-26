"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { OBJETS } from "@/lib/creations/objets";
import { MAX_TEXT, TEMPLATES, type Template } from "@/lib/customization";
import { currencyLabel, formatPrice, parseAmountToCents } from "@/lib/format";
import { canEmbroider, embroideryCents, type TechniqueFields } from "@/lib/techniques";
import { cn } from "@/lib/utils";
import { BigField, control, errorText, hintText, moneyInput, SectionTitle, smallControl, Toggle } from "./fields";

export type CustomSettings = TechniqueFields & { customTemplate: string; customTextMax: number; customImage: boolean; customImageSurchargeCents: number };

/** Réglages d'un nouveau produit : ceux que la base donne par défaut. */
const DEFAULTS: CustomSettings = {
  customTemplate: "",
  customTextMax: MAX_TEXT,
  customImage: true,
  customImageSurchargeCents: 0,
  customSurchargeCents: 0,
  customPrint: true,
  customPrintMinDays: 1,
  customPrintMaxDays: 1,
  customEmbroidery: false,
  customEmbroideryCents: 500_000,
  customEmbroideryMinDays: 2,
  customEmbroideryMaxDays: 3,
  customThreadAreaCm2: 100,
  customThreadColors: 3,
  customThreadAreaCents: 200_000,
  customThreadColorCents: 100_000,
  customWeaving: false,
  customWeavingCents: null,
  customWeavingMinDays: 2,
  customWeavingMaxDays: 2,
};

const SHAPES = Object.values(OBJETS);
const OTHERS = TEMPLATES.filter((key) => !SHAPES.some((o) => o.modele === key));
const EXAMPLE = { areaCm2: 250, colors: 5 };
type Errors = Record<string, string | undefined>;

const tile =
  "relative flex h-34.5 min-w-0 cursor-pointer flex-col items-center gap-2.5 rounded-[1.6rem] bg-[#f1f1f1] px-1.5 pt-3.5 pb-3 text-center leading-tight font-semibold break-words hover:bg-[#e6e6e6] has-checked:bg-jaune";

/** Forme de l'objet : une photo par forme courante, « Autre forme » ouvre la liste du reste. Un seul champ part : customTemplate. */
function ShapePicker({ value, onChange, error }: { value: string; onChange: (template: string) => void; error?: string }) {
  const t = useTranslations("admin.customization");
  const id = useId();
  const [other, setOther] = useState(OTHERS.some((key) => key === value));
  const radio = (checked: boolean, choose: () => void, label: string) => (
    <input type="radio" name="shape" checked={checked} onChange={choose} aria-label={label} className="absolute inset-0 cursor-pointer appearance-none rounded-[inherit]" />
  );
  return (
    <div role="radiogroup" aria-labelledby={`${id}-titre`} aria-describedby={error ? `${id}-erreur` : undefined}>
      <h3 id={`${id}-titre`} className="mb-2.5 font-bold">
        {t("template")}
      </h3>
      <input type="hidden" name="customTemplate" value={value} />
      <div className="grid grid-cols-2 gap-2 min-[375px]:grid-cols-3 sm:grid-cols-5">
        {SHAPES.map(({ modele, image, dimensions: [w, h] }) => {
          const label = t(`templates.${modele}`);
          return (
            <label key={modele} className={tile}>
              {radio(!other && value === modele, () => (setOther(false), onChange(modele)), label)}
              <span className="flex min-h-0 flex-1 items-end">
                <Image src={image} alt="" width={w} height={h} sizes="100px" className="max-h-full w-auto max-w-20 object-contain" />
              </span>
              {label}
            </label>
          );
        })}
        <label className={cn(tile, "justify-center")}>
          {radio(other, () => (setOther(true), onChange("")), t("other"))}
          {t("other")}
        </label>
        <label className={cn(tile, "justify-center")}>
          {radio(!other && value === "", () => (setOther(false), onChange("")), t("none"))}
          {t("none")}
        </label>
      </div>
      {other && (
        // `required` : sans choix, « Autre forme » partirait comme « Se vend tel quel ».
        <BigField as="select" name="otherShape" label={t("otherLabel")} required value={value} onChange={(ev) => onChange(ev.target.value)} className="mt-4 max-w-80">
          <option value="" disabled>
            {t("otherPlaceholder")}
          </option>
          {OTHERS.map((key) => (
            <option key={key} value={key}>
              {t(`templates.${key}`)}
            </option>
          ))}
        </BigField>
      )}
      {error && (
        <p id={`${id}-erreur`} role="alert" tabIndex={-1} className={cn(errorText, "mt-3")}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Une ligne : interrupteur à gauche, réglages à droite (dessous sur téléphone). Coupée, ses champs ne partent pas. */
function Row({ id, on, toggle, fields }: { id: string; on: boolean; toggle: React.ReactNode; fields?: React.ReactNode }) {
  return (
    <div className="grid items-center gap-x-3.5 gap-y-3 border-b py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
      {toggle}
      {fields && (
        <fieldset disabled={!on} aria-labelledby={`${id}-title`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_4.5rem] gap-x-3 pl-18 min-[375px]:grid-cols-[minmax(0,1fr)_5.5rem] sm:grid-cols-[9.375rem_4.625rem] sm:pl-0">
          {fields}
        </fieldset>
      )}
    </div>
  );
}

/** Petit champ d'une ligne. Plusieurs lignes ont le même libellé : le nom accessible y ajoute celui de la technique. */
function RowField({ row, label, error, ...props }: { row: string; label: string; error?: string } & Omit<React.ComponentProps<"input">, "className">) {
  const id = useId();
  return (
    <>
      {/* Deux rangées partagées avec le champ voisin : les cases restent alignées si un libellé passe à la ligne. */}
      <div className="row-span-2 grid min-w-0 grid-rows-subgrid">
        <label id={`${id}-l`} htmlFor={id} className="mb-1 self-end text-[0.9375rem] font-semibold">
          {label}
        </label>
        <input
          {...props}
          id={id}
          type="text"
          aria-labelledby={`${id}-l ${row}-title`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-e` : undefined}
          className={cn(control, "h-11 rounded-full px-4")}
        />
      </div>
      {/* Sous les deux champs, sur toute leur largeur : la case des jours est trop étroite pour une phrase. */}
      {error && (
        <p id={`${id}-e`} className={cn(errorText, "order-last col-span-full mt-1.5")}>
          {error}
        </p>
      )}
    </>
  );
}

export function Personalisation({
  product,
  currency,
  template,
  setTemplate,
  print,
  setPrint,
  unmeasured,
  errors: e,
}: {
  product?: CustomSettings;
  currency: string;
  template: string;
  setTemplate: (template: string) => void;
  /** Tenue par la page : l'aperçu ajoute le prix de l'impression à celui de l'objet. */
  print: { on: boolean; price: string };
  setPrint: (patch: Partial<{ on: boolean; price: string }>) => void;
  /** Tailles dont la surface imprimable reste à saisir ; [""] pour un objet sans taille. */
  unmeasured: string[];
  errors: Errors;
}) {
  const t = useTranslations("admin.customization");
  const ts = useTranslations("admin.products");
  const locale = useLocale();
  const unit = currencyLabel(currency);
  const p = product ?? DEFAULTS;
  // Un objet qui n'a jamais été personnalisable n'a pas de choix à respecter : textes et photos partent allumés.
  const fresh = !p.customTemplate && p.customTextMax === 0 && !p.customImage;
  const [embroidery, setEmbroidery] = useState(p.customEmbroidery);
  const [weaving, setWeaving] = useState(p.customWeaving);
  const [image, setImage] = useState(fresh || p.customImage);
  const [text, setText] = useState(fresh || p.customTextMax > 0);
  const [thread, setThread] = useState({
    customEmbroideryPrice: moneyInput(p.customEmbroideryCents),
    customThreadArea: String(p.customThreadAreaCm2),
    customThreadColors: String(p.customThreadColors),
    customThreadAreaPrice: moneyInput(p.customThreadAreaCents),
    customThreadColorPrice: moneyInput(p.customThreadColorCents),
  });
  type ThreadField = keyof typeof thread;
  const bind = (name: ThreadField) => ({ name, value: thread[name], onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setThread((prev) => ({ ...prev, [name]: ev.target.value })) });

  const days = (min: number, max: number) => (min === max ? String(min) : t("daysRange", { min, max }));
  const textile = canEmbroider(template);
  const surcharge = t("surcharge", { currency: unit });

  const amount = (name: ThreadField) => (thread[name].trim() ? parseAmountToCents(thread[name]) : NaN);
  const example = embroideryCents(
    { cents: amount("customEmbroideryPrice"), areaCm2: amount("customThreadArea") / 100, colors: amount("customThreadColors") / 100, areaCents: amount("customThreadAreaPrice"), colorCents: amount("customThreadColorPrice") },
    EXAMPLE,
  );

  const threadField = (label: string, name: ThreadField, suffix: string) => (
    <div>
      <label className="grid min-h-11 grid-cols-[minmax(0,1fr)_5.75rem_2.25rem] items-center gap-2.5 text-[1.0625rem] leading-snug sm:grid-cols-[minmax(0,16.9rem)_5.75rem_2.25rem]">
        {label}
        <input {...bind(name)} type="text" inputMode="numeric" aria-invalid={e[name] ? true : undefined} aria-describedby={e[name] ? `${name}-erreur` : undefined} className={smallControl} />
        <span>{suffix}</span>
      </label>
      {e[name] && (
        <p id={`${name}-erreur`} className={cn(errorText, "mt-1")}>
          {e[name]}
        </p>
      )}
    </div>
  );

  return (
    <section aria-labelledby="titre-personnalisation">
      <SectionTitle id="titre-personnalisation" note={t("description")}>
        {t("title")}
      </SectionTitle>
      <ShapePicker value={template} onChange={setTemplate} error={e.customTemplate} />
      {/* Sans forme, les réglages restent dans la page (désactivés, donc ni envoyés ni validés) : rien n'est perdu si l'on revient en arrière. */}
      <fieldset disabled={!template} hidden={!template} aria-labelledby="titre-personnalisation" className="mt-4 min-w-0">
        <Row
          id="impression"
          on={print.on}
          toggle={<Toggle id="impression" name="customPrint" title={t("print")} note={t("printHint")} checked={print.on} onChange={(ev) => setPrint({ on: ev.target.checked })} error={e.customTechniques} />}
          fields={
            <>
              <RowField row="impression" label={surcharge} name="customSurcharge" inputMode="decimal" placeholder="0" value={print.price} onChange={(ev) => setPrint({ price: ev.target.value })} error={e.customSurcharge} />
              <RowField row="impression" label={t("days")} name="customPrintDays" defaultValue={days(p.customPrintMinDays, p.customPrintMaxDays)} error={e.customPrintDays} />
            </>
          }
        />
        <fieldset disabled={!textile} hidden={!textile} aria-labelledby="broderie-title" className="min-w-0">
          <Row
            id="broderie"
            on={embroidery}
            toggle={<Toggle id="broderie" name="customEmbroidery" title={t("embroidery")} note={t("embroideryHint")} checked={embroidery} onChange={(ev) => setEmbroidery(ev.target.checked)} />}
            fields={
              <>
                <RowField row="broderie" label={surcharge} inputMode="decimal" {...bind("customEmbroideryPrice")} error={e.customEmbroideryPrice} />
                <RowField row="broderie" label={t("days")} name="customEmbroideryDays" defaultValue={days(p.customEmbroideryMinDays, p.customEmbroideryMaxDays)} error={e.customEmbroideryDays} />
              </>
            }
          />
          {embroidery && unmeasured.length > 0 && (
            <div className="max-w-[35rem] pt-4">
              <p className={errorText}>{unmeasured[0] === "" ? ts("embroideryHiddenOne") : ts("embroideryHidden", { count: unmeasured.length, sizes: unmeasured.join(", ") })}</p>
              <p className={cn(hintText, "mt-1")}>{t("embroideryArea")}</p>
            </div>
          )}
          <fieldset disabled={!embroidery} hidden={!embroidery} aria-labelledby="titre-fil" className="my-4 min-w-0 rounded-[2rem] bg-rose px-5 py-5.5 sm:ml-18 sm:px-7 sm:py-6">
            <h3 id="titre-fil" className="mb-3 text-[1.1875rem] font-bold">
              {t("thread")}
            </h3>
            <div className="grid gap-2.5">
              {threadField(t("threadArea"), "customThreadArea", "cm²")}
              {threadField(t("threadColors"), "customThreadColors", "")}
              {threadField(t("threadAreaPrice"), "customThreadAreaPrice", unit)}
              {threadField(t("threadColorPrice"), "customThreadColorPrice", unit)}
            </div>
            <p className="mt-4.5 border-t-2 border-foreground pt-4 text-[1.0625rem] leading-snug">
              {Number.isFinite(example) ? t.rich("threadExample", { price: formatPrice(example, currency, locale), b: (chunks) => <b className="whitespace-nowrap">{chunks}</b> }) : t("threadIncomplete")}
            </p>
          </fieldset>
        </fieldset>
        <Row
          id="tressage"
          on={weaving}
          toggle={<Toggle id="tressage" name="customWeaving" title={t("weaving")} note={t("weavingHint")} checked={weaving} onChange={(ev) => setWeaving(ev.target.checked)} />}
          fields={
            <>
              <RowField row="tressage" label={surcharge} name="customWeavingPrice" inputMode="decimal" placeholder={print.price || "0"} defaultValue={moneyInput(p.customWeavingCents)} error={e.customWeavingPrice} />
              <RowField row="tressage" label={t("days")} name="customWeavingDays" defaultValue={days(p.customWeavingMinDays, p.customWeavingMaxDays)} error={e.customWeavingDays} />
            </>
          }
        />
        <Row
          id="photos-client"
          on={image}
          toggle={<Toggle id="photos-client" name="customImage" title={t("image")} note={t("imageHint")} checked={image} onChange={(ev) => setImage(ev.target.checked)} />}
          fields={
            <RowField row="photos-client" label={surcharge} name="customImageSurcharge" inputMode="decimal" placeholder="0" defaultValue={p.customImageSurchargeCents ? moneyInput(p.customImageSurchargeCents) : ""} error={e.customImageSurcharge} />
          }
        />
        {!text && <input type="hidden" name="customTextMax" value="0" />}
        <Row
          id="textes"
          on={text}
          // Coupé, le nombre de caractères n'est plus un champ : le refus « ni texte ni photo » se lit sur l'interrupteur.
          toggle={<Toggle id="textes" title={t("text")} note={t("textHint")} checked={text} onChange={(ev) => setText(ev.target.checked)} error={text ? undefined : e.customTextMax} />}
          fields={<RowField row="textes" label={t("textMax")} name="customTextMax" inputMode="numeric" maxLength={2} defaultValue={String(p.customTextMax || MAX_TEXT)} error={text ? e.customTextMax : undefined} />}
        />
        <p className={cn(hintText, "mt-3 max-w-[35rem]")}>{t("daysNote")}</p>
      </fieldset>
    </section>
  );
}

/** Objet dont on a la photo détourée et la zone d'impression, pour cette forme. */
export const objectFor = (template: string) => SHAPES.find((o) => o.modele === (template as Template));
