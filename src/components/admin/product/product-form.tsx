"use client";

import { useActionState, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { deleteProduct, saveProduct } from "@/actions/admin/products";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { buttonVariants } from "@/components/ui/button";
import { currencyLabel } from "@/lib/format";
import { PRODUCT_FIELDS, untranslatedFields } from "@/lib/localize";
import { mmToCm } from "@/lib/print-areas";
import { ConfirmAction } from "../actions";
import { ImageUploader } from "../image-uploader";
import { FrenchReference, LanguageTabs } from "../language-tabs";
import { BigField, focusSoon, hintText, moneyInput, SectionTitle, Toggle } from "./fields";
import { RemovedNotice } from "./notice";
import { Personalisation, type CustomSettings } from "./personalisation";
import { Preview } from "./preview";
import { Sizes } from "./sizes";
import { Stock } from "./stock";
import { gridFrom, removeColor, removeSize, restore, type Grid, type Removed } from "./stock-grid";

type Texts = Record<(typeof PRODUCT_FIELDS)[number], string>;

type Product = CustomSettings &
  Texts & {
    id: string;
    slug: string;
    priceCents: number;
    compareAtCents: number | null;
    sku: string;
    stock: number;
    status: string;
    featured: boolean;
    categoryId: string;
    images: { url: string }[];
    variants: { label: string; color: string; stock: number }[];
    printAreas: { label: string; widthMm: number; heightMm: number }[];
    translations: ({ locale: string } & Texts)[];
  };

const TRANSLATED = ["en", "mg"] as const;
type Translated = (typeof TRANSLATED)[number];
/** Longueurs maximales, identiques en français et dans les traductions (`saveProduct`). */
const MAX = { name: 120, tagline: 140, description: 5000, details: 3000 };

const textsOf = (source?: Partial<Texts>): Texts => ({ name: source?.name ?? "", tagline: source?.tagline ?? "", description: source?.description ?? "", details: source?.details ?? "" });

/** Fiche d'un produit, à créer ou à modifier. `storeHref` : sa page en boutique quand il est en ligne. */
export function ProductForm({ product, categories, currency, storeHref }: { product?: Product; categories: { id: string; name: string }[]; currency: string; storeHref?: string }) {
  const [state, action] = useActionState(saveProduct.bind(null, product?.id ?? null), {});
  const t = useTranslations("admin.product");
  const tl = useTranslations("admin.languages");
  const ts = useTranslations("admin.products");
  const locale = useLocale();
  const e: Record<string, string | undefined> = state.fieldErrors ?? {};

  // Textes tenus en mémoire : ils alimentent le titre, l'aperçu, le compteur « à traduire » et le texte de référence.
  const [texts, setTexts] = useState<Record<Locale, Texts>>(() => ({
    fr: textsOf(product),
    en: textsOf(product?.translations.find((tr) => tr.locale === "en")),
    mg: textsOf(product?.translations.find((tr) => tr.locale === "mg")),
  }));
  const [images, setImages] = useState(() => product?.images.map((i) => i.url) ?? []);
  const [price, setPrice] = useState(() => moneyInput(product?.priceCents));
  const [template, setTemplate] = useState(product?.customTemplate ?? "");
  const [print, setPrint] = useState({ on: product?.customPrint ?? true, price: product?.customSurchargeCents ? moneyInput(product.customSurchargeCents) : "" });
  // Un produit archivé le reste tant qu'on ne l'a pas remis en ligne.
  const offline = product?.status === "ARCHIVED" ? "ARCHIVED" : "DRAFT";
  const [online, setOnline] = useState((product?.status ?? "ACTIVE") === "ACTIVE");

  const [grid, setGrid] = useState(() => gridFrom(product ?? { stock: 0, variants: [] }, locale));
  const [objectArea, setObjectArea] = useState(() => {
    const area = product?.printAreas.find((a) => a.label === "");
    return { width: area ? mmToCm(area.widthMm, locale) : "", height: area ? mmToCm(area.heightMm, locale) : "" };
  });
  // Retraits à annuler, le dernier d'abord : retirer trois tailles de suite se rattrape jusqu'à la première.
  const [undo, setUndo] = useState<Removed[]>([]);
  const removed = undo.at(-1);
  // Le serveur désigne une case par son rang : dès que la grille change, ses refus ne désignent plus rien.
  const [corrected, setCorrected] = useState<unknown>(null);
  const live = corrected === state ? {} : e;
  const cell = live.cellIndex === undefined ? undefined : Number(live.cellIndex);

  const changeGrid = (next: Grid) => {
    // Une rangée ajoutée depuis a pu reprendre les quantités : « Rétablir » ne vaut plus.
    if (next.sizes.length !== grid.sizes.length || next.colors.length !== grid.colors.length) setUndo([]);
    setGrid(next);
    setCorrected(state);
  };
  const remove = (result: { grid: Grid; removed: Removed }) => {
    changeGrid(result.grid);
    setUndo(result.removed.count > 0 ? [...undo, result.removed] : undo);
    // Le bouton cliqué a disparu. Avec des quantités en jeu, l'annonce prend le focus ; sinon, le titre de la section.
    if (result.removed.count === 0) focusSoon(result.removed.kind === "size" ? "#titre-tailles" : "#titre-stock");
  };
  const notice = (kind: Removed["kind"]) =>
    removed?.kind === kind && (
      <RemovedNotice
        removed={removed}
        onRestore={() => {
          changeGrid(restore(grid, removed));
          setUndo(undo.slice(0, -1));
          focusSoon(removed.kind === "size" ? `[data-size="${removed.row.key}"] input` : `[data-color="${removed.color}"] input[type="text"]`);
        }}
      />
    );

  const middle = grid.sizes[Math.floor((grid.sizes.length - 1) / 2)];
  const area = middle ? { width: middle.width, height: middle.height, size: middle.label.trim() } : { ...objectArea, size: "" };
  const name = texts.fr.name.trim();
  const saveLabel = product ? t("save") : t("create");

  const setText = (l: Locale, field: keyof Texts) => (ev: { target: { value: string } }) => {
    const value = ev.target.value;
    setTexts((prev) => ({ ...prev, [l]: { ...prev[l], [field]: value } }));
  };
  const fieldName = (field: keyof Texts, l: Locale) => (l === "fr" ? field : `${field}_${l}`);
  const hasError = (l: Locale) => PRODUCT_FIELDS.some((f) => e[fieldName(f, l)]);
  const missing = Object.fromEntries(TRANSLATED.map((l) => [l, untranslatedFields(texts.fr, texts[l], PRODUCT_FIELDS).length]));

  const translatedPanel = (l: Translated) => {
    // Le nom accessible dit la langue : « Nom (anglais) ».
    const props = (field: keyof Texts) => ({
      label: t(field),
      "aria-label": tl("inLanguage", { field: t(field), language: tl(`names.${l}`) }),
      name: fieldName(field, l),
      lang: l,
      value: texts[l][field],
      onChange: setText(l, field),
      maxLength: MAX[field],
      error: e[fieldName(field, l)],
    });
    return (
      <div className="grid gap-4.5">
        <p className={hintText}>{tl("fallbackNote")}</p>
        <BigField {...props("name")} />
        <FrenchReference text={texts.fr.name} />
        <BigField {...props("tagline")} />
        <FrenchReference text={texts.fr.tagline} />
        <BigField as="textarea" {...props("description")} rows={4} />
        <FrenchReference text={texts.fr.description} />
        <BigField as="textarea" {...props("details")} rows={3} />
        <FrenchReference text={texts.fr.details} />
      </div>
    );
  };

  return (
    <Form action={action}>
      {/*
        Bande rose d'un bord à l'autre du contenu : la mise en page du back-office a des marges, l'ombre couvre ce qui
        reste au-delà de sa largeur maximale (une ombre n'élargit pas la page).
      */}
      <header className="-mx-4 -mt-6 bg-rose px-4 pt-3 pb-6.5 shadow-[0_0_0_100vmax_var(--rose)] [clip-path:inset(0_-100vmax)] md:-mx-8 md:-mt-8 md:px-11 md:pt-5.5 md:pb-8.5">
        <Link href="/admin/products" className="-ml-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-full pr-2 font-semibold">
          <ChevronLeft className="size-5" aria-hidden /> {ts("title")}
        </Link>
        <div className="flex flex-col gap-4.5 md:flex-row md:items-end md:justify-between md:gap-10">
          <h1 className="display min-w-0 text-[3.125rem] wrap-anywhere md:text-[4rem] xl:text-[5rem]">{name || product?.name || ts("newTitle")}</h1>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            {storeHref && (
              <Link href={storeHref} target="_blank" className={buttonVariants({ variant: "outline", size: "xl", className: "border-2 border-foreground bg-transparent text-base font-semibold hover:bg-foreground hover:text-background" })}>
                {ts("viewInStore")}
              </Link>
            )}
            <SubmitButton size="xl" className="text-base font-semibold">
              {saveLabel}
            </SubmitButton>
          </div>
        </div>
      </header>

      {/* Sur une colonne, dans l'ordre du DOM : aperçu, réglages, publication. Sur deux, l'aperçu et la publication passent à droite. */}
      <div className="grid gap-x-16 gap-y-11 pt-6.5 pb-5 md:px-3 md:pt-11 md:pb-9 xl:grid-cols-[minmax(0,1fr)_21.25rem] xl:grid-rows-[auto_1fr] xl:gap-y-9">
        <div className="min-w-0 xl:col-start-2">
          <Preview name={name} photo={images[0]} price={price} printPrice={print.on ? print.price : null} template={template} area={area} currency={currency} />
        </div>

        <div className="flex min-w-0 flex-col gap-12.5 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:gap-15.5">
          <section aria-labelledby="titre-mots">
            <SectionTitle id="titre-mots">{t("words")}</SectionTitle>
            <LanguageTabs
              response={state}
              missing={missing}
              errors={{ fr: hasError("fr"), en: hasError("en"), mg: hasError("mg") }}
              panels={{
                fr: (
                  <div className="grid gap-4.5">
                    <BigField label={t("name")} name="name" value={texts.fr.name} onChange={setText("fr", "name")} error={e.name} required />
                    <BigField label={t("tagline")} name="tagline" value={texts.fr.tagline} onChange={setText("fr", "tagline")} error={e.tagline} hint={t("taglineHint")} />
                    <BigField as="textarea" label={t("description")} name="description" value={texts.fr.description} onChange={setText("fr", "description")} error={e.description} required rows={4} />
                    <BigField as="textarea" label={t("details")} name="details" value={texts.fr.details} onChange={setText("fr", "details")} error={e.details} rows={3} hint={t("detailsHint")} />
                  </div>
                ),
                en: translatedPanel("en"),
                mg: translatedPanel("mg"),
              }}
            />
          </section>

          <section aria-labelledby="titre-photos">
            <SectionTitle id="titre-photos" note={t("photosHint")}>
              {t("photos")}
            </SectionTitle>
            <ImageUploader images={images} setImages={setImages} />
          </section>

          <section aria-labelledby="titre-prix">
            <SectionTitle id="titre-prix">{t("pricing")}</SectionTitle>
            <div className="grid gap-4.5 *:min-w-0 sm:grid-cols-2">
              <BigField label={t("price", { currency: currencyLabel(currency) })} name="price" inputMode="decimal" value={price} onChange={(ev) => setPrice(ev.target.value)} error={e.price} required />
              <BigField label={t("compareAt", { currency: currencyLabel(currency) })} name="compareAt" inputMode="decimal" defaultValue={moneyInput(product?.compareAtCents)} error={e.compareAt} hint={t("compareAtHint")} />
            </div>
            <Sizes
              grid={grid}
              setGrid={changeGrid}
              onRemove={(key) => remove(removeSize(grid, key))}
              printable={template !== ""}
              objectArea={objectArea}
              setObjectArea={(next) => {
                setObjectArea(next);
                setCorrected(state);
              }}
              // Le rang d'une case, couleur par couleur, donne celui de sa taille.
              errors={{ sizes: live.sizes, size: cell === undefined ? undefined : cell % Math.max(1, grid.sizes.length), areas: live.areas, areaLabel: live.areaLabel }}
            >
              {notice("size")}
            </Sizes>
          </section>

          <Stock grid={grid} setGrid={changeGrid} onRemove={(color) => remove(removeColor(grid, color))} errors={{ stock: live.stock, cells: live.cells, cell }}>
            {notice("color")}
          </Stock>

          <Personalisation product={product} currency={currency} template={template} setTemplate={setTemplate} print={print} setPrint={(patch) => setPrint((prev) => ({ ...prev, ...patch }))} errors={e} />
        </div>

        <div className="grid min-w-0 content-start gap-4.5 xl:col-start-2">
          <input type="hidden" name="status" value={online ? "ACTIVE" : offline} />
          <Toggle side="right" title={t("online")} note={t(online ? "onlineOn" : offline === "ARCHIVED" ? "onlineArchived" : "onlineDraft")} checked={online} onChange={(ev) => setOnline(ev.target.checked)} error={e.status} />
          <Toggle side="right" name="featured" title={t("featured")} note={t("featuredHint")} defaultChecked={product?.featured} />
          <BigField as="select" label={t("category")} name="categoryId" defaultValue={product?.categoryId ?? ""} error={e.categoryId} required>
            <option value="" disabled>
              {t("categoryPlaceholder")}
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </BigField>
          <BigField label={t("sku")} name="sku" defaultValue={product?.sku} error={e.sku} required />
          <BigField label={t("slug")} name="slug" defaultValue={product?.slug} error={e.slug} hint={t("slugHint")} />
          <FormAlert state={state} />
          <SubmitButton size="2xl" className="w-full">
            {saveLabel}
          </SubmitButton>
          {product && (
            <ConfirmAction
              action={deleteProduct.bind(null, product.id)}
              title={ts("confirmTitle", { name: product.name })}
              description={ts("confirmDescription")}
              redirectTo="/admin/products"
              variant="link"
              size="xl"
              className="w-fit px-0 text-base font-semibold text-foreground underline"
            >
              {t("delete")}
            </ConfirmAction>
          )}
        </div>
      </div>
    </Form>
  );
}
