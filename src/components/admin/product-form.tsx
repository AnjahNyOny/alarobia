"use client";

import { useActionState, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { saveProduct } from "@/actions/admin/products";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { PRODUCT_STATUSES } from "@/lib/constants";
import { MAX_TEXT, TEMPLATES } from "@/lib/customization";
import { centsToInput, currencyLabel } from "@/lib/format";
import { PRODUCT_FIELDS, untranslatedFields } from "@/lib/localize";
import { MAX_VARIANT_LABEL, MAX_VARIANTS } from "@/lib/variants";
import { ImageUploader } from "./image-uploader";
import { FrenchReference, LanguageTabs } from "./language-tabs";
import { Card } from "./ui";

type Texts = Record<(typeof PRODUCT_FIELDS)[number], string>;

type Product = {
  id: string; name: string; slug: string; tagline: string; description: string; details: string;
  priceCents: number; compareAtCents: number | null; sku: string; stock: number; status: string;
  featured: boolean; categoryId: string; images: { url: string }[];
  variants?: { id: string; label: string; stock: number }[];
  translations: ({ locale: string } & Texts)[];
  customTemplate: string; customColors: string; customTextMax: number; customImage: boolean; customSurchargeCents: number; customImageSurchargeCents?: number;
};

const TRANSLATED = ["en", "mg"] as const;
type Translated = (typeof TRANSLATED)[number];
/** Longueurs maximales, identiques en français et dans les traductions (`saveProduct`). */
const MAX = { name: 120, tagline: 140, description: 5000, details: 3000 };

const textsOf = (source?: Partial<Texts>): Texts => ({ name: source?.name ?? "", tagline: source?.tagline ?? "", description: source?.description ?? "", details: source?.details ?? "" });

export function ProductForm({ product, categories, currency }: { product?: Product; categories: { id: string; name: string }[]; currency: string }) {
  const [state, action] = useActionState(saveProduct.bind(null, product?.id ?? null), {});
  const t = useTranslations("admin.product");
  const tc = useTranslations("admin.customization");
  const tl = useTranslations("admin.languages");
  const ta = useTranslations("admin");
  const e = state.fieldErrors ?? {};

  // Textes tenus en mémoire : ils alimentent le compteur « à traduire » et le texte de référence pendant la saisie.
  const [texts, setTexts] = useState<Record<Locale, Texts>>(() => ({
    fr: textsOf(product),
    en: textsOf(product?.translations.find((tr) => tr.locale === "en")),
    mg: textsOf(product?.translations.find((tr) => tr.locale === "mg")),
  }));
  const [template, setTemplate] = useState(product?.customTemplate ?? "");
  const [variants, setVariants] = useState<{ key: number; label: string; stock: string }[]>(() =>
    (product?.variants ?? []).map((v, i) => ({ key: i + 1, label: v.label, stock: String(v.stock) })),
  );
  const nextKey = useRef((product?.variants?.length ?? 0) + 1);
  const hasVariants = variants.length > 0;
  const totalVariantStock = variants.reduce((sum, v) => sum + (/^\d+$/.test(v.stock.trim()) ? Number(v.stock.trim()) : 0), 0);
  const setText = (locale: Locale, field: keyof Texts) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = ev.target.value;
    setTexts((prev) => ({ ...prev, [locale]: { ...prev[locale], [field]: value } }));
  };

  const fieldName = (field: keyof Texts, locale: Locale) => (locale === "fr" ? field : `${field}_${locale}`);
  const hasError = (locale: Locale) => PRODUCT_FIELDS.some((f) => e[fieldName(f, locale)]);
  const missing = Object.fromEntries(TRANSLATED.map((l) => [l, untranslatedFields(texts.fr, texts[l], PRODUCT_FIELDS).length]));

  const translatedPanel = (locale: Translated) => {
    // Le nom accessible dit la langue : « Nom du produit (anglais) ».
    const props = (field: keyof Texts, label: string) => ({
      label,
      "aria-label": tl("inLanguage", { field: label, language: tl(`names.${locale}`) }),
      name: fieldName(field, locale),
      lang: locale,
      value: texts[locale][field],
      onChange: setText(locale, field),
      maxLength: MAX[field],
      error: e[fieldName(field, locale)],
    });
    return (
      <div className="grid gap-4">
        <p className="text-[0.8125rem] text-muted-foreground">{tl("fallbackNote")}</p>
        <Field {...props("name", t("name"))} />
        <FrenchReference text={texts.fr.name} />
        <Field {...props("tagline", t("tagline"))} />
        <FrenchReference text={texts.fr.tagline} />
        <Field as="textarea" {...props("description", t("description"))} rows={5} />
        <FrenchReference text={texts.fr.description} />
        <Field as="textarea" {...props("details", t("details"))} rows={4} />
        <FrenchReference text={texts.fr.details} />
      </div>
    );
  };

  return (
    <Form action={action} className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="grid min-w-0 content-start gap-4">
        <Card title={t("info")}>
          <LanguageTabs
            response={state}
            missing={missing}
            errors={{ fr: hasError("fr"), en: hasError("en"), mg: hasError("mg") }}
            panels={{
              fr: (
                <div className="grid gap-4">
                  <Field label={t("name")} name="name" value={texts.fr.name} onChange={setText("fr", "name")} error={e.name} required />
                  <Field label={t("tagline")} name="tagline" value={texts.fr.tagline} onChange={setText("fr", "tagline")} error={e.tagline} optional={ta("optional")} hint={t("taglineHint")} />
                  <Field as="textarea" label={t("description")} name="description" value={texts.fr.description} onChange={setText("fr", "description")} error={e.description} required rows={5} />
                  <Field as="textarea" label={t("details")} name="details" value={texts.fr.details} onChange={setText("fr", "details")} error={e.details} optional={ta("optional")} rows={4} hint={t("detailsHint")} />
                </div>
              ),
              en: translatedPanel("en"),
              mg: translatedPanel("mg"),
            }}
          />
        </Card>
        <Card title={t("photos")} description={t("photosHint")}>
          <ImageUploader initial={product?.images.map((i) => i.url) ?? []} />
        </Card>
        <Card title={t("priceStock")}>
          <div className="grid gap-4 *:min-w-0 sm:grid-cols-2">
            <Field label={t("price", { currency: currencyLabel(currency) })} name="price" inputMode="decimal" defaultValue={centsToInput(product?.priceCents)} error={e.price} required placeholder={currency === "MGA" ? "25 000" : "0,00"} />
            <Field label={t("compareAt", { currency: currencyLabel(currency) })} name="compareAt" inputMode="decimal" defaultValue={centsToInput(product?.compareAtCents)} error={e.compareAt} optional={ta("optional")} placeholder={currency === "MGA" ? "30 000" : "0,00"} hint={t("compareAtHint")} />
            <Field label={t("sku")} name="sku" defaultValue={product?.sku} error={e.sku} required />
            {hasVariants ? (
              <div className="grid content-start gap-1.5">
                <p className="text-sm font-medium">{t("stockTotal")}</p>
                <p className="flex h-10 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm tabular-nums">{totalVariantStock}</p>
                <input type="hidden" name="stock" value={totalVariantStock} />
              </div>
            ) : (
              <Field label={t("stock")} name="stock" type="number" min={0} step={1} defaultValue={product?.stock ?? 0} error={e.stock} required />
            )}
          </div>
          <div className="mt-5 border-t pt-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-medium">{t("variantsTitle")}</h3>
                <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{t("variantsHint")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!hasVariants && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const base = nextKey.current;
                      nextKey.current += 4;
                      setVariants(["S", "M", "L", "XL"].map((label, i) => ({ key: base + i, label, stock: "0" })));
                    }}
                  >
                    {t("variantsPreset")}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={variants.length >= MAX_VARIANTS}
                  onClick={() => setVariants((prev) => [...prev, { key: nextKey.current++, label: "", stock: "0" }])}
                >
                  <Plus aria-hidden /> {t("variantAdd")}
                </Button>
              </div>
            </div>
            {hasVariants && (
              <div className="mt-3 grid gap-2">
                <div className="grid grid-cols-[minmax(0,1fr)_5.5rem_2.5rem] gap-2 text-xs font-medium text-muted-foreground">
                  <span>{t("variantLabel")}</span>
                  <span>{t("variantStock")}</span>
                  <span className="sr-only">{ta("common.actions")}</span>
                </div>
                {variants.map((v, i) => {
                  const nameLabel = v.label.trim() || `#${i + 1}`;
                  return (
                    <div key={v.key} className="grid grid-cols-[minmax(0,1fr)_5.5rem_2.5rem] items-center gap-2">
                      <input
                        type="text"
                        name="variantLabel"
                        value={v.label}
                        maxLength={MAX_VARIANT_LABEL}
                        placeholder={t("variantLabelPlaceholder")}
                        aria-label={t("variantLabelN", { n: i + 1 })}
                        onChange={(ev) => {
                          const val = ev.target.value;
                          setVariants((prev) => prev.map((row) => (row.key === v.key ? { ...row, label: val } : row)));
                        }}
                        className="h-10 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                      />
                      <input
                        type="number"
                        name="variantStock"
                        value={v.stock}
                        min={0}
                        step={1}
                        aria-label={t("variantStockFor", { label: nameLabel })}
                        onChange={(ev) => {
                          const val = ev.target.value;
                          setVariants((prev) => prev.map((row) => (row.key === v.key ? { ...row, stock: val } : row)));
                        }}
                        className="h-10 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="size-10 p-0"
                        aria-label={t("variantRemove", { label: nameLabel })}
                        onClick={() => setVariants((prev) => prev.filter((row) => row.key !== v.key))}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
            {e.variants && (
              <p role="alert" tabIndex={-1} className="mt-2 text-sm text-destructive">
                {e.variants}
              </p>
            )}
          </div>
        </Card>
        <Card title={tc("title")} description={tc("description")}>
          <div className="grid gap-4">
            <Field as="select" label={tc("template")} name="customTemplate" value={template} onChange={(ev) => setTemplate(ev.target.value)} error={e.customTemplate} hint={tc("templateHint")}>
              <option value="">{tc("templates.none")}</option>
              {TEMPLATES.map((key) => (
                <option key={key} value={key}>{tc(`templates.${key}`)}</option>
              ))}
            </Field>
            {/* Sans gabarit, les réglages restent dans la page (désactivés, donc ni envoyés ni validés) : rien n'est perdu si l'on revient en arrière. */}
            <fieldset disabled={!template} hidden={!template} className="grid min-w-0 gap-4">
              <div className="grid gap-4 *:min-w-0 sm:grid-cols-3">
                <Field label={tc("textMax")} name="customTextMax" type="number" min={0} max={MAX_TEXT} step={1} defaultValue={product?.customTextMax ?? 0} error={e.customTextMax} hint={tc("textMaxHint", { max: MAX_TEXT })} />
                <Field label={tc("surcharge", { currency: currencyLabel(currency) })} name="customSurcharge" inputMode="decimal" defaultValue={product?.customSurchargeCents ? centsToInput(product.customSurchargeCents) : ""} error={e.customSurcharge} optional={ta("optional")} hint={tc("surchargeHint")} />
                <Field label={tc("imageSurcharge", { currency: currencyLabel(currency) })} name="customImageSurcharge" inputMode="decimal" defaultValue={product?.customImageSurchargeCents ? centsToInput(product.customImageSurchargeCents) : ""} error={e.customImageSurcharge} optional={ta("optional")} hint={tc("imageSurchargeHint")} />
              </div>
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" name="customImage" defaultChecked={product?.customImage} className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]" />
                <span>
                  <span className="font-medium">{tc("image")}</span>
                  <span className="block text-[0.8125rem] text-muted-foreground">{tc("imageHint")}</span>
                </span>
              </label>
            </fieldset>
          </div>
        </Card>
      </div>

      <div className="grid min-w-0 content-start gap-4">
        <Card title={t("publication")}>
          <div className="grid gap-4">
            <Field as="select" label={t("status")} name="status" defaultValue={product?.status ?? "ACTIVE"} error={e.status} hint={t("statusHint")}>
              {PRODUCT_STATUSES.map((s) => (
                <option key={s} value={s}>{t(`statuses.${s}`)}</option>
              ))}
            </Field>
            <Field as="select" label={t("category")} name="categoryId" defaultValue={product?.categoryId ?? ""} error={e.categoryId} required>
              <option value="" disabled>{t("categoryPlaceholder")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Field>
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" name="featured" defaultChecked={product?.featured} className="mt-0.5 size-4 accent-[var(--brand)]" />
              <span>
                <span className="font-medium">{t("featured")}</span>
                <span className="block text-[0.8125rem] text-muted-foreground">{t("featuredHint")}</span>
              </span>
            </label>
          </div>
        </Card>
        <Card title={t("seo")}>
          <Field label={t("slug")} name="slug" defaultValue={product?.slug} error={e.slug} optional={ta("optional")} hint={t("slugHint")} />
        </Card>
        {/*
          Collée en bas de l'écran sur ordinateur seulement : la colonne de droite y est aussi haute que le formulaire.
          Sous 1024 px, la colonne n'est pas plus haute que son contenu et la barre recouvrait la carte « Publication » :
          elle reste à sa place, à la fin du formulaire, avec le message d'erreur juste au-dessus du bouton.
        */}
        <div className="grid gap-3 rounded-lg border bg-card p-4 lg:sticky lg:bottom-4 lg:shadow-sm">
          <FormAlert state={state} />
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/products" className={buttonVariants({ variant: "outline", size: "md" })}>{t("cancel")}</Link>
            <SubmitButton className="flex-1">{product ? t("save") : t("create")}</SubmitButton>
          </div>
        </div>
      </div>
    </Form>
  );
}
