"use client";

import { useCallback, useId, useMemo, useRef, useState, useTransition } from "react";
import { Eraser, ImagePlus, Loader2, Plus, RotateCcw, Search, Sparkles, Trash2, Type } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { addCustomized } from "@/actions/customizer";
import { AddToCart, ColorPicker, StockStatus, VariantPicker } from "@/components/store/add-to-cart";
import { useCartUI } from "@/components/store/cart-context";
import { Stepper } from "@/components/store/quantity";
import { Button } from "@/components/ui/button";
import {
  cleanText,
  COLORS,
  countImages,
  FONT_CATEGORIES,
  FONT_CATALOG,
  GARMENT_PALETTE,
  inkReadable,
  isPrinted,
  MAX_IMAGES_PER_SIDE,
  MAX_TEXTS_PER_SIDE,
  MAX_TOTAL_IMAGES,
  pricingBreakdown,
  resolveColor,
  sideHasContent,
  TEXT_PALETTE,
  textLength,
  type Design,
  type FontCategory,
  type Side,
} from "@/lib/customization";
import { MOCKUPS } from "@/lib/customizer/mockup";
import { formatPrice } from "@/lib/format";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { chooseColor, chosenVariant, type Choice } from "@/lib/variant-choice";
import { colorsOf, type VariantOption } from "@/lib/variants";
import { useCustomizer, type ToolTab } from "./customizer-context";
import { fontStyle } from "./fonts";
import { removeAiBackground, removeSolidBackground } from "./remove-background";
import { canvasBlob, sendBlob, sendImage, type SendError } from "./send-image";
import { ensureFont, loadImage, loadUserImages, paintMockup, paintZone } from "./texture";

/**
 * Colonne de réglages de la fiche d'un produit personnalisable :
 * - Onglet « Photos » : achat habituel et invitation à personnaliser.
 * - Onglet « Personnaliser » : interface studio compacte organisée en 3 outils
 *   (Texte, Images, Couleur) pour éviter tout défilement interminable sur mobile,
 *   avec nuanciers horizontaux, carrousel de polices et détourage en 1 clic.
 */
const STONE = "#f3f2ee";

function ColorPalette({
  label,
  palette,
  value,
  onChange,
  allowNone,
  noneLabel,
  customLabel,
  wrap = false,
}: {
  label: string;
  palette: readonly string[];
  value: string | null;
  onChange: (hex: string | null) => void;
  allowNone?: boolean;
  noneLabel?: string;
  customLabel: string;
  /** En grille multi-lignes (ex. onglet Couleur dédié), sinon ruban horizontal compact sur mobile. */
  wrap?: boolean;
}) {
  const pickerId = useId();
  const resolved = value ? resolveColor(value).toLowerCase() : null;

  return (
    <fieldset className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="display-sm text-base">{label}</legend>
        <label
          htmlFor={pickerId}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-2 py-1 text-xs font-medium hover:bg-stone"
        >
          <span
            aria-hidden
            className="size-4 shrink-0 rounded-full border border-foreground/30"
            style={{
              background: resolved ?? "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)",
            }}
          />
          <span className="tabular-nums">{resolved ? resolved.toUpperCase() : customLabel}</span>
          <input
            id={pickerId}
            type="color"
            value={resolved ?? "#1f2547"}
            onChange={(e) => onChange(e.target.value.toLowerCase())}
            aria-label={customLabel}
            className="sr-only"
          />
        </label>
      </div>
      <div
        className={cn(
          "mt-2 gap-2",
          wrap
            ? "flex flex-wrap"
            : "relative flex flex-nowrap overflow-x-auto px-0.5 py-1 sm:flex-wrap sm:overflow-visible",
        )}
      >
        {allowNone && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-pressed={resolved === null}
            title={noneLabel}
            className={cn(
              "flex h-8 shrink-0 items-center rounded-full border px-2.5 text-xs font-medium transition-colors",
              resolved === null ? "border-foreground bg-foreground text-background" : "border-input bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {noneLabel}
          </button>
        )}
        {palette.map((hex) => {
          const active = resolved === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex.toLowerCase())}
              aria-label={hex.toUpperCase()}
              aria-pressed={active}
              className={cn(
                "size-8 shrink-0 rounded-full border border-foreground/25 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:size-7",
                active && "scale-105 outline-2 outline-offset-2 outline-foreground",
              )}
              style={{ background: hex }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}

function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  unit = "",
  onReset,
  resetLabel,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  unit?: string;
  onReset?: () => void;
  resetLabel?: string;
}) {
  const id = useId();
  return (
    <div className="grid grid-cols-[6.75rem_1fr_auto] items-center gap-2">
      <label htmlFor={id} className="text-xs font-medium sm:text-sm">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-8 w-full min-w-0 accent-brand"
      />
      <div className="flex min-w-11 items-center justify-end gap-1 text-xs text-muted-foreground tabular-nums">
        <span>
          {value}
          {unit}
        </span>
        {onReset && value !== 0 && (
          <button
            type="button"
            onClick={onReset}
            aria-label={resetLabel}
            title={resetLabel}
            className="rounded p-0.5 text-muted-foreground hover:bg-stone hover:text-foreground"
          >
            <RotateCcw className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export function BuyBox({
  productId,
  stock,
  variants = [],
  priceCents,
  currency,
  surcharge,
  children,
}: {
  productId: string;
  stock: number;
  variants?: VariantOption[];
  priceCents: number;
  currency: string;
  surcharge: string;
  total?: string;
  children?: React.ReactNode;
}) {
  const {
    options,
    mode,
    setMode,
    activeTool,
    setActiveTool,
    design,
    selected,
    setSelected,
    setColor,
    addText,
    updateText,
    removeText,
    addImage,
    updateImage,
    removeImage,
  } = useCustomizer()!;
  const t = useTranslations("customizer");
  const tp = useTranslations("product");
  const locale = useLocale();
  const { setOpen } = useCartUI();

  const [size, setSize] = useState("");
  const [choiceError, setChoiceError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [pending, start] = useTransition();
  const [sending, setSending] = useState(false);
  const [imageError, setImageError] = useState<SendError | null>(null);
  const [fontCategory, setFontCategory] = useState<"all" | FontCategory>("all");
  const [fontQuery, setFontQuery] = useState("");
  const [bgTolerance, setBgTolerance] = useState(32);
  const [bgBusy, setBgBusy] = useState<null | { kind: "solid" | "ai"; percent?: number }>(null);
  const [originals, setOriginals] = useState<Record<string, string>>({});

  const fileInput = useRef<HTMLInputElement>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);
  const textId = useId();
  const fontSearchId = useId();

  // Suivi par couleur : la couleur du dessin est celle de la case. Une seule valeur, donc jamais deux couleurs différentes.
  const stockColors = colorsOf(variants).length > 0;
  const choice: Choice = { size, color: stockColors ? design.color : "" };
  const selectedVariant = chosenVariant(variants, choice);
  const activeStock = selectedVariant ? selectedVariant.stock : stock;
  const choose = (next: Choice) => {
    setSize(next.size);
    if (stockColors) setColor(next.color);
    setChoiceError(false);
    const v = chosenVariant(variants, next);
    if (v) setQuantity((q) => Math.max(1, Math.min(q, v.stock, 10)));
  };

  // Les quatre écritures du site ont un nom traduit ; les autres gardent celui de leur police.
  const fontName = useCallback((f: (typeof FONT_CATALOG)[number]) => ("googleFamily" in f ? f.label : t(`fonts.${f.key}`)), [t]);
  const filteredFonts = useMemo(() => {
    const q = fontQuery.trim().toLowerCase();
    return FONT_CATALOG.filter((f) => {
      if (fontCategory !== "all" && f.category !== fontCategory) return false;
      if (!q) return true;
      return fontName(f).toLowerCase().includes(q) || f.label.toLowerCase().includes(q) || f.key.toLowerCase().includes(q);
    });
  }, [fontCategory, fontQuery, fontName]);

  if (mode === "photos")
    return (
      <div className="grid gap-4">
        <AddToCart productId={productId} stock={stock} variants={variants} choice={choice} onChoiceChange={choose}>
          {children}
        </AddToCart>
        {stock > 0 && (
          <button type="button" onClick={() => setMode("custom")} className="rounded-sm bg-highlight px-4 py-3 text-left text-highlight-foreground">
            <span className="display-sm block text-xl">{t("invite.title")}</span>
            <span className="text-sm">{options.surchargeCents > 0 ? t("invite.text", { surcharge }) : t("invite.textFree")}</span>
          </button>
        )}
      </div>
    );

  const activeSide = design[design.side];
  const activeText =
    (selected?.kind === "text" ? activeSide.texts.find((x) => x.id === selected.id) : null) ??
    activeSide.texts[0] ??
    null;
  const activeImage =
    (selected?.kind === "image" ? activeSide.images.find((x) => x.id === selected.id) : null) ??
    activeSide.images[0] ??
    null;

  const textValue = activeText?.text ?? "";
  const cleanedActiveText = cleanText(textValue);
  const count = textLength(cleanedActiveText);
  const sample = cleanedActiveText || t("fontSample");

  const printed = isPrinted(design);
  const totalImages = countImages(design);
  const activeSideTextCount = activeSide.texts.filter((x) => cleanText(x.text) !== "").length;
  const canAddMoreImages = activeSide.images.length < MAX_IMAGES_PER_SIDE && totalImages < MAX_TOTAL_IMAGES;
  const breakdown = pricingBreakdown(options, design);
  const unitCents = priceCents + breakdown.totalSurchargeCents;
  const fmt = (cents: number) => formatPrice(cents, currency, locale);

  const handlePrimaryTextChange = (raw: string) => {
    if (textLength(cleanText(raw)) > options.textMax) return;
    if (!activeText) {
      if (raw !== "") addText(raw);
    } else if (raw === "" && activeSide.texts.length === 1) {
      removeText(activeText.id);
    } else {
      updateText(activeText.id, { text: raw });
    }
  };

  const pickFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImageError(null);
    setActiveTool("images");
    const remainingSide = MAX_IMAGES_PER_SIDE - activeSide.images.length;
    const remainingTotal = MAX_TOTAL_IMAGES - totalImages;
    const limit = Math.max(0, Math.min(remainingSide, remainingTotal));
    const list = Array.from(files).slice(0, limit);
    if (list.length === 0) return;

    setSending(true);
    for (const chosen of list) {
      const sent = await sendImage(chosen);
      if (sent.ok) {
        const id = addImage(sent.image.name);
        if (id) setOriginals((prev) => ({ ...prev, [id]: sent.image.name }));
      } else {
        setImageError(sent.error);
        break;
      }
    }
    setSending(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  const applyBgRemoval = async (kind: "solid" | "ai") => {
    if (!activeImage || bgBusy) return;
    const sourceFile = originals[activeImage.id] ?? activeImage.file;
    if (!originals[activeImage.id]) setOriginals((prev) => ({ ...prev, [activeImage.id]: sourceFile }));
    setBgBusy({ kind, percent: kind === "ai" ? 5 : undefined });
    try {
      const url = `/uploads/${sourceFile}`;
      const blob =
        kind === "solid"
          ? await removeSolidBackground(url, bgTolerance)
          : await removeAiBackground(url, (percent) => setBgBusy({ kind: "ai", percent }));
      const sent = await sendBlob(blob);
      if (!sent.ok) {
        toast.error(t(`upload.${sent.error}`));
      } else {
        updateImage(activeImage.id, { file: sent.image.name });
        toast.success(t("bgRemoved"));
      }
    } catch {
      toast.error(t("bgError"));
    } finally {
      setBgBusy(null);
    }
  };

  const restoreOriginal = () => {
    if (!activeImage) return;
    const original = originals[activeImage.id];
    if (original && original !== activeImage.file) {
      updateImage(activeImage.id, { file: original });
    }
  };

  const renderPrintPng = async (
    canvas: HTMLCanvasElement,
    finalDesign: Design,
    loadedImages: Map<string, HTMLImageElement>,
    side: Side,
  ): Promise<string | null> => {
    for (const longSide of [undefined, 1200, 900]) {
      paintZone(canvas, options.template, finalDesign, loadedImages, { side, longSide });
      const blob = await canvasBlob(canvas, "image/png");
      if (blob.size > MAX_UPLOAD_BYTES) continue;
      const sent = await sendBlob(blob);
      if (!sent.ok) {
        toast.error(t(`upload.${sent.error}`));
        return null;
      }
      return sent.image.name;
    }
    toast.error(t("upload.tooLarge"));
    return null;
  };

  const add = () => {
    if (variants.length > 0 && !selectedVariant) {
      setChoiceError(true);
      firstRadioRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      firstRadioRef.current?.focus();
      return;
    }
    start(async () => {
      if (!printed) return;
      const cleanSide = (s: Design["front"]) => ({
        texts: s.texts
          .map((item) => ({ ...item, text: cleanText(item.text) }))
          .filter((item) => item.text !== ""),
        images: s.images,
      });
      const final: Design = {
        side: design.side,
        color: design.color,
        front: cleanSide(design.front),
        back: cleanSide(design.back),
      };
      const hasFront = sideHasContent(final.front);
      const hasBack = sideHasContent(final.back);
      if (!hasFront && !hasBack) return;

      try {
        const allFiles = [...final.front.images, ...final.back.images].map((i) => i.file);
        const allTexts = [...final.front.texts, ...final.back.texts];
        const [frontPhoto, backPhoto, loadedImages] = await Promise.all([
          hasFront ? loadImage(MOCKUPS[options.template].front.src) : Promise.resolve(null),
          hasBack ? loadImage(MOCKUPS[options.template].back.src) : Promise.resolve(null),
          loadUserImages(allFiles),
          ...allTexts.map((tx) => ensureFont(tx.font, tx.text)),
        ]);

        const canvas = document.createElement("canvas");
        const primarySide: Side = hasFront ? "front" : "back";
        const primaryPhoto = primarySide === "front" ? frontPhoto : backPhoto;

        paintMockup(canvas, options.template, final, primaryPhoto, loadedImages, 640, { background: STONE, side: primarySide });
        const preview = await sendBlob(await canvasBlob(canvas, "image/jpeg", 0.86));
        if (!preview.ok) return void toast.error(t(`upload.${preview.error}`));

        let previewBack: string | null = null;
        if (hasFront && hasBack) {
          paintMockup(canvas, options.template, final, backPhoto, loadedImages, 640, { background: STONE, side: "back" });
          const sentBack = await sendBlob(await canvasBlob(canvas, "image/jpeg", 0.86));
          if (!sentBack.ok) return void toast.error(t(`upload.${sentBack.error}`));
          previewBack = sentBack.image.name;
        }

        const printFront = hasFront ? await renderPrintPng(canvas, final, loadedImages, "front") : null;
        if (hasFront && !printFront) return;
        const printBack = hasBack ? await renderPrintPng(canvas, final, loadedImages, "back") : null;
        if (hasBack && !printBack) return;

        const res = await addCustomized({
          productId,
          ...(selectedVariant && { variantId: selectedVariant.id }),
          quantity,
          design: final,
          preview: preview.image.name,
          previewBack,
          print: printFront ?? printBack,
          printBack: printFront ? printBack : null,
        });
        if (res.error) toast.error(res.error);
        else start(() => setOpen(true));
      } catch {
        toast.error(t("upload.network"));
      }
    });
  };

  const isOriginalColor = resolveColor(design.color).toLowerCase() === COLORS.blanc.toLowerCase();
  const hasOriginalToRestore = Boolean(activeImage && originals[activeImage.id] && originals[activeImage.id] !== activeImage.file);

  const tools: { key: ToolTab; label: string; icon: React.ReactNode; badge?: React.ReactNode }[] = [
    ...(options.textMax > 0
      ? [
          {
            key: "text" as const,
            label: t("tools.text"),
            icon: <Type className="size-4 shrink-0" aria-hidden />,
            badge: activeSideTextCount > 0 ? <span className="rounded-full bg-background/20 px-1.5 text-[0.6875rem] tabular-nums">{activeSideTextCount}</span> : null,
          },
        ]
      : []),
    ...(options.allowImage
      ? [
          {
            key: "images" as const,
            label: t("tools.images"),
            icon: <ImagePlus className="size-4 shrink-0" aria-hidden />,
            badge: activeSide.images.length > 0 ? <span className="rounded-full bg-background/20 px-1.5 text-[0.6875rem] tabular-nums">{activeSide.images.length}</span> : null,
          },
        ]
      : []),
    {
      key: "color" as const,
      label: t("tools.color"),
      icon: <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-current/45" style={{ background: resolveColor(design.color) }} />,
    },
  ];

  return (
    <div className="grid gap-4">
      {/* Entrée fichier toujours montée pour permettre l'envoi depuis n'importe quel onglet */}
      {options.allowImage && (
        <input
          ref={fileInput}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          aria-label={t("imageAdd")}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => pickFiles(e.target.files)}
        />
      )}

      {/* Barre d'outils studio (Texte | Images | Couleur) */}
      <div role="tablist" aria-label={t("tools.label")} className="grid grid-cols-3 gap-1.5 rounded-md border border-input bg-stone/60 p-1">
        {tools.map((tool) => {
          const active = activeTool === tool.key;
          return (
            <button
              key={tool.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTool(tool.key)}
              className={cn(
                "flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-sm px-1.5 text-xs font-medium transition-colors sm:px-2 sm:text-sm",
                active ? "bg-foreground text-background shadow-xs" : "text-foreground/80 hover:bg-card hover:text-foreground",
              )}
            >
              {tool.icon}
              <span className="truncate">{tool.label}</span>
              {tool.badge}
            </button>
          );
        })}
      </div>

      {/* PANNEAU 1 : TEXTE */}
      {activeTool === "text" && options.textMax > 0 && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 rounded-md border bg-card/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={textId} className="display-sm text-base">
              {t("text")} <span className="font-sans text-xs font-normal text-muted-foreground [font-stretch:100%]">({t(`sides.${design.side}`)})</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
                {t("counter", { count, max: options.textMax })}
              </span>
              {activeSide.texts.length > 0 && activeSide.texts.length < MAX_TEXTS_PER_SIDE && (
                <Button type="button" variant="outline" size="sm" onClick={() => addText("")} className="h-7 px-2 text-xs">
                  <Plus className="size-3.5" aria-hidden />
                  {t("textAdd")}
                </Button>
              )}
            </div>
          </div>

          {activeSide.texts.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {activeSide.texts.map((layer, idx) => {
                const isSel = activeText?.id === layer.id;
                const chipText = cleanText(layer.text) || t("textLayerN", { n: idx + 1 });
                return (
                  <div key={layer.id} className={cn("inline-flex max-w-full items-center rounded-md border text-xs", isSel ? "border-foreground bg-foreground text-background" : "border-input bg-card")}>
                    <button
                      type="button"
                      onClick={() => setSelected({ kind: "text", id: layer.id })}
                      className="max-w-32 truncate px-2 py-1 font-medium"
                    >
                      {chipText}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeText(layer.id)}
                      aria-label={t("textRemove")}
                      className={cn("px-1.5 py-1 opacity-80 hover:opacity-100", isSel ? "text-background" : "text-muted-foreground hover:text-destructive")}
                    >
                      <Trash2 className="size-3" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex gap-2">
            <input
              id={textId}
              type="text"
              value={textValue}
              autoComplete="off"
              enterKeyHint="done"
              placeholder={t("textPlaceholder")}
              onChange={(e) => handlePrimaryTextChange(e.target.value)}
              className="display-sm h-11 min-w-0 flex-1 rounded-md border-2 border-foreground bg-card px-3 text-lg outline-none placeholder:text-muted-foreground/70 focus-visible:ring-4 focus-visible:ring-ring/30"
            />
            {activeText && (
              <Button type="button" variant="ghost" size="icon" aria-label={t("textRemove")} onClick={() => removeText(activeText.id)} className="h-11 w-11 shrink-0">
                <Trash2 className="size-4" aria-hidden />
              </Button>
            )}
          </div>

          {/* Raccourci rapide vers l'ajout d'image tant qu'aucun texte n'est saisi */}
          {!cleanedActiveText && options.allowImage && (
            <div className="flex items-center justify-between gap-2 border-t pt-3">
              <p className="text-xs text-muted-foreground">{t("sideIndependent")}</p>
              <Button type="button" variant="outline" size="sm" disabled={sending || !canAddMoreImages} onClick={() => fileInput.current?.click()}>
                {sending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ImagePlus className="size-3.5" aria-hidden />}
                {t("imageAdd")}
              </Button>
            </div>
          )}

          {activeText && cleanedActiveText && (
            <div className="grid min-w-0 gap-4 border-t pt-3.5">
              {/* Polices : catégories en ruban horizontal + carrousel 2 lignes sur mobile (pas de piège de scroll vertical) */}
              <fieldset className="relative min-w-0">
                {/* Enfant direct du fieldset, sinon il ne nomme pas le groupe ; le titre visible partage sa ligne avec la recherche. */}
                <legend className="sr-only">{t("font")}</legend>
                <div className="flex items-center justify-between gap-2">
                  <span aria-hidden className="display-sm text-base">
                    {t("font")} <span className="font-sans text-xs font-normal text-muted-foreground [font-stretch:100%]">({FONT_CATALOG.length})</span>
                  </span>
                  <div className="relative w-36 sm:w-44">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input
                      id={fontSearchId}
                      type="search"
                      value={fontQuery}
                      onChange={(e) => setFontQuery(e.target.value)}
                      placeholder={t("fontSearch")}
                      aria-label={t("fontSearch")}
                      className="h-8 w-full rounded-md border border-input bg-card pr-2 pl-7 text-xs outline-none focus-visible:border-foreground"
                    />
                  </div>
                </div>

                <div className="relative mt-2 flex flex-nowrap gap-1 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  <button
                    type="button"
                    onClick={() => setFontCategory("all")}
                    aria-pressed={fontCategory === "all"}
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      fontCategory === "all" ? "border-foreground bg-foreground text-background" : "border-input bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t("fontCategories.all")}
                  </button>
                  {FONT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFontCategory(cat)}
                      aria-pressed={fontCategory === cat}
                      className={cn(
                        "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                        fontCategory === cat ? "border-foreground bg-foreground text-background" : "border-input bg-card text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t(`fontCategories.${cat}`)}
                    </button>
                  ))}
                </div>

                <div className="relative mt-2 grid grid-flow-col grid-rows-2 auto-cols-[8.75rem] gap-1.5 overflow-x-auto pb-1.5 lg:max-h-60 lg:grid-flow-row lg:grid-cols-2 lg:grid-rows-none lg:auto-cols-auto lg:overflow-x-visible lg:overflow-y-auto lg:pr-1">
                  {filteredFonts.map((f) => (
                    <label key={f.key} className="relative min-w-0 cursor-pointer">
                      <input
                        type="radio"
                        name={`police-${activeText.id}`}
                        value={f.key}
                        checked={activeText.font === f.key}
                        onChange={() => updateText(activeText.id, { font: f.key })}
                        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                      <span className="flex h-13 flex-col items-center justify-center overflow-hidden rounded-md border border-input bg-card px-2 text-center peer-checked:border-2 peer-checked:border-foreground peer-checked:bg-stone peer-focus-visible:ring-3 peer-focus-visible:ring-ring/40">
                        <span aria-hidden className="w-full truncate text-base leading-tight sm:text-lg" style={fontStyle(f.key)}>
                          {sample}
                        </span>
                        <span className="w-full truncate text-[0.6875rem] text-muted-foreground">{fontName(f)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {/* Couleur du texte + Contour */}
              <ColorPalette
                label={t("ink")}
                palette={TEXT_PALETTE}
                value={activeText.color}
                onChange={(hex) => hex && updateText(activeText.id, { color: hex })}
                customLabel={t("customColor")}
              />
              {!inkReadable(activeText.color, design.color) && (
                <p className="text-xs text-amber-700 dark:text-amber-400">{t("lowContrastHint")}</p>
              )}

              <div className="grid gap-1.5">
                <ColorPalette
                  label={t("stroke")}
                  palette={TEXT_PALETTE.slice(0, 14)}
                  value={activeText.strokeColor}
                  onChange={(hex) =>
                    updateText(activeText.id, {
                      strokeColor: hex,
                      strokeWidth: hex ? activeText.strokeWidth || 30 : 0,
                    })
                  }
                  allowNone
                  noneLabel={t("strokeNone")}
                  customLabel={t("customColor")}
                />
                {activeText.strokeColor && (
                  <Slider
                    label={t("strokeWidth")}
                    value={activeText.strokeWidth}
                    onChange={(strokeWidth) => updateText(activeText.id, { strokeWidth })}
                  />
                )}
              </div>

              {/* Placement & rotation */}
              <div className="grid gap-0.5 border-t pt-2.5">
                <Slider label={t("textSize")} value={activeText.size} onChange={(size) => updateText(activeText.id, { size })} />
                <Slider label={t("textX")} value={activeText.x} onChange={(x) => updateText(activeText.id, { x })} />
                <Slider label={t("textY")} value={activeText.y} onChange={(y) => updateText(activeText.id, { y })} />
                <Slider
                  label={t("rotation")}
                  min={-180}
                  max={180}
                  unit="°"
                  value={activeText.rotation}
                  onChange={(rotation) => updateText(activeText.id, { rotation })}
                  onReset={() => updateText(activeText.id, { rotation: 0 })}
                  resetLabel={t("resetRotation")}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* PANNEAU 2 : IMAGES & DÉTOURAGE */}
      {activeTool === "images" && options.allowImage && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 rounded-md border bg-card/70 p-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="display-sm text-base">
              {t("image")} <span className="font-sans text-xs font-normal text-muted-foreground [font-stretch:100%]">({t(`sides.${design.side}`)})</span>
            </p>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("imageCount", { count: totalImages, max: MAX_TOTAL_IMAGES })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={sending || !canAddMoreImages}
              onClick={() => fileInput.current?.click()}
            >
              {sending ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
              {sending ? t("imageSending") : activeSide.images.length > 0 ? t("imageAddMore") : t("imageAdd")}
            </Button>
            {options.imageSurchargeCents > 0 && (
              <span className="text-xs text-muted-foreground">
                {t("extraImageRate", { amount: fmt(options.imageSurchargeCents) })}
              </span>
            )}
          </div>

          {imageError ? (
            <p role="alert" className="border-l-4 border-destructive pl-3 text-sm font-medium text-destructive">
              {t(`upload.${imageError}`)}
            </p>
          ) : (
            activeSide.images.length === 0 && <p className="text-xs text-muted-foreground">{t("imageHint")}</p>
          )}

          {activeSide.images.length > 0 && (
            <div className="relative flex flex-nowrap gap-2.5 overflow-x-auto pt-2 pb-1 sm:flex-wrap sm:overflow-visible">
              {activeSide.images.map((layer, idx) => {
                const isSel = activeImage?.id === layer.id;
                return (
                  <div
                    key={layer.id}
                    className={cn(
                      "relative shrink-0 rounded-md border p-1 transition-colors",
                      isSel ? "border-2 border-foreground bg-stone" : "border-input bg-card hover:border-foreground/50",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelected({ kind: "image", id: layer.id })}
                      aria-label={t("imageLayerN", { n: idx + 1 })}
                      aria-pressed={isSel}
                      className="block size-14 overflow-hidden rounded-sm bg-[repeating-conic-gradient(#e5e4df_0%_25%,#f7f6f2_0%_50%)] [background-size:10px_10px]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/uploads/${layer.file}`} alt={t("imageYours")} className="size-full object-contain" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeImage(layer.id)}
                      aria-label={t("imageRemove")}
                      className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full border border-input bg-card text-muted-foreground shadow-xs hover:border-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-3" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeImage && (
            <div className="grid gap-3 border-t pt-3">
              <div className="grid gap-2 rounded-md border border-dashed bg-stone/60 p-2.5">
                <p className="text-xs font-semibold">{t("bgTitle")}</p>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={bgBusy !== null}
                    onClick={() => applyBgRemoval("solid")}
                  >
                    {bgBusy?.kind === "solid" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Eraser className="size-3.5" aria-hidden />}
                    {t("bgSolid")}
                  </Button>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    disabled={bgBusy !== null}
                    onClick={() => applyBgRemoval("ai")}
                  >
                    {bgBusy?.kind === "ai" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
                    {bgBusy?.kind === "ai" ? t("bgAiWorking", { percent: bgBusy.percent ?? 10 }) : t("bgAi")}
                  </Button>
                  {hasOriginalToRestore && (
                    <Button type="button" variant="ghost" size="sm" disabled={bgBusy !== null} onClick={restoreOriginal}>
                      <RotateCcw className="size-3.5" aria-hidden />
                      {t("bgRestore")}
                    </Button>
                  )}
                </div>
                <Slider label={t("bgTolerance")} min={5} max={90} value={bgTolerance} onChange={setBgTolerance} />
              </div>

              <div className="grid gap-0.5">
                <Slider label={t("imageSize")} value={activeImage.size} onChange={(size) => updateImage(activeImage.id, { size })} />
                <Slider label={t("imageX")} value={activeImage.x} onChange={(x) => updateImage(activeImage.id, { x })} />
                <Slider label={t("imageY")} value={activeImage.y} onChange={(y) => updateImage(activeImage.id, { y })} />
                <Slider
                  label={t("rotation")}
                  min={-180}
                  max={180}
                  unit="°"
                  value={activeImage.rotation}
                  onChange={(rotation) => updateImage(activeImage.id, { rotation })}
                  onReset={() => updateImage(activeImage.id, { rotation: 0 })}
                  resetLabel={t("resetRotation")}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* PANNEAU 3 : COULEUR DE L'OBJET */}
      {activeTool === "color" && (
        <div className="grid min-w-0 gap-3 rounded-md border bg-card/70 p-3.5">
          {stockColors ? (
            <ColorPicker legend={t("objectColor")} variants={variants} value={design.color} onChange={(color) => choose(chooseColor(variants, choice, color))} />
          ) : (
            <ColorPalette
              label={t("objectColor")}
              palette={GARMENT_PALETTE}
              value={design.color}
              onChange={(hex) => hex && setColor(hex)}
              customLabel={t("customColor")}
              wrap
            />
          )}
          {!stockColors && !isOriginalColor && (
            <button
              type="button"
              onClick={() => setColor("blanc")}
              className="inline-flex w-fit items-center gap-1 text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              <RotateCcw className="size-3" aria-hidden />
              {t("resetColor")}
            </button>
          )}
        </div>
      )}

      {/* Bloc taille, tarif détaillé et ajout au panier */}
      <div className="grid gap-3.5 border-t-2 border-foreground pt-4">
        {variants.length > 0 && <VariantPicker variants={variants} value={choice} onChange={choose} error={choiceError} firstRadioRef={firstRadioRef} />}
        <StockStatus stock={activeStock} />
        {!printed && <p className="text-xs text-muted-foreground sm:text-sm">{t("emptyHint")}</p>}
        {printed && breakdown.totalSurchargeCents > 0 && (
          <div className="grid gap-1 rounded-md bg-stone/70 p-3">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium">
                {breakdown.printedSides === 2
                  ? t("surchargeTwoSides", { surcharge: `+ ${fmt(breakdown.sideSurchargeCents)}` })
                  : t("surcharge", { surcharge: `+ ${fmt(breakdown.sideSurchargeCents)}` })}
              </span>
              <span className="display-sm text-2xl tabular-nums">{fmt(unitCents)}</span>
            </div>
            {breakdown.extraImages > 0 && breakdown.imageSurchargeCents > 0 && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {t("surchargeExtraImages", {
                  count: breakdown.extraImages,
                  amount: `+ ${fmt(breakdown.imageSurchargeCents)}`,
                })}
              </p>
            )}
          </div>
        )}
        {activeStock === 0 ? (
          <Button size="xl" disabled className="w-full">
            {tp("soldOut")}
          </Button>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Stepper value={quantity} max={Math.min(activeStock, 10)} onChange={setQuantity} disabled={pending} label={tp("quantity")} />
            <Button size="xl" className="flex-1" disabled={pending || sending || bgBusy !== null || !printed} focusableWhenDisabled onClick={add}>
              {pending && <Loader2 className="animate-spin" aria-hidden />}
              {tp("add")}
            </Button>
          </div>
        )}
        {printed && <p className="text-xs text-muted-foreground sm:text-sm">{t("noReturn")}</p>}
        <button type="button" onClick={() => setMode("photos")} className="justify-self-start text-sm font-medium underline underline-offset-4">
          {t("backToPhotos")}
        </button>
      </div>
    </div>
  );
}
