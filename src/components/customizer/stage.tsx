"use client";

import { useState } from "react";
import { Maximize2, Minimize2, Scan } from "lucide-react";
import { useTranslations } from "next-intl";
import { Gallery } from "@/components/store/gallery";
import { cleanText, SIDES } from "@/lib/customization";
import { cn } from "@/lib/utils";
import { useCustomizer } from "./customizer-context";
import LiveObject from "./live-object";

/**
 * Colonne de gauche de la fiche d'un produit personnalisable :
 * - Onglets « Photos » et « Personnaliser »
 * - En mode personnalisation : barre compacte collée sans interstice sous l'en-tête sur mobile,
 *   sélecteur unique Devant / Arrière (radios accessibles), bouton Zone et Agrandir/Réduire.
 */
export function Stage({ images, name }: { images: string[]; name: string }) {
  const { options, mode, setMode, design, setSide, setSelected, moveLayer } = useCustomizer()!;
  const t = useTranslations("customizer");
  const [showGuide, setShowGuide] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const activeSide = design[design.side];
  const texts = activeSide.texts.map((item) => cleanText(item.text)).filter(Boolean);
  const imgCount = activeSide.images.length;
  const label = [
    t("alt", { name, side: t(`sides.${design.side}`) }),
    ...texts.map((text) => t("summary.text", { text })),
    imgCount === 1 ? t("summary.image") : imgCount > 1 ? t("summary.images", { count: imgCount }) : "",
  ]
    .filter(Boolean)
    .join(", ");

  const tab = (key: "photos" | "custom") => (
    <button
      key={key}
      type="button"
      role="tab"
      id={`onglet-${key}`}
      aria-selected={mode === key}
      aria-controls="scene-produit"
      tabIndex={mode === key ? 0 : -1}
      onClick={() => setMode(key)}
      className={cn(
        "display-sm rounded-sm px-2.5 py-1 text-sm sm:px-3.5 sm:py-2 sm:text-lg",
        mode === key ? "bg-highlight text-highlight-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {t(`tabs.${key}`)}
    </button>
  );

  const sideCount = (s: "front" | "back") =>
    design[s].texts.filter((x) => cleanText(x.text) !== "").length + design[s].images.length;

  return (
    <div
      className={cn(
        "min-w-0",
        mode === "custom" &&
          "sticky top-16 z-20 -mx-4 border-b border-border/80 bg-background px-4 pt-2 pb-2.5 sm:-mx-6 sm:px-6 lg:top-20 lg:mx-0 lg:self-start lg:border-b-0 lg:px-0 lg:pt-0 lg:pb-0",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 lg:mb-3">
        <div
          role="tablist"
          aria-label={t("tabs.label")}
          className="flex gap-1"
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            const next = mode === "photos" ? "custom" : "photos";
            setMode(next);
            document.getElementById(`onglet-${next}`)?.focus();
          }}
        >
          {tab("photos")}
          {tab("custom")}
        </div>

        {mode === "custom" && (
          <div className="flex items-center gap-1.5">
            <fieldset aria-label={t("side")} className="flex min-w-0 items-center rounded-md border border-input bg-card p-0.5">
              {SIDES.map((s) => {
                const c = sideCount(s);
                return (
                  <label key={s} className="relative cursor-pointer">
                    <input
                      type="radio"
                      name="face"
                      value={s}
                      checked={design.side === s}
                      onChange={() => setSide(s)}
                      className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                    <span className="flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-muted-foreground transition-colors peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:ring-2 peer-focus-visible:ring-ring sm:px-2.5">
                      <span>{t(`sides.${s}`)}</span>
                      {c > 0 && (
                        <span className="rounded-full bg-background/20 px-1 text-[0.625rem] tabular-nums">{c}</span>
                      )}
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <button
              type="button"
              onClick={() => setShowGuide((g) => !g)}
              aria-pressed={showGuide}
              aria-label={t("zoneGuide")}
              title={t("zoneGuide")}
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-md border text-xs font-medium transition-colors sm:w-auto sm:gap-1 sm:px-2",
                showGuide ? "border-foreground bg-stone text-foreground" : "border-input text-muted-foreground hover:text-foreground",
              )}
            >
              <Scan className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">{t("zoneGuide")}</span>
            </button>
          </div>
        )}
      </div>

      <div id="scene-produit" role="tabpanel" aria-labelledby={`onglet-${mode}`}>
        {mode === "photos" ? (
          <Gallery images={images} name={name} />
        ) : (
          <div className="relative">
            <LiveObject
              template={options.template}
              design={design}
              label={label}
              showGuide={showGuide}
              caption={false}
              onSelect={setSelected}
              onMoveLayer={moveLayer}
              className={cn(
                "rounded-sm bg-stone transition-[height] duration-200 lg:aspect-square lg:h-auto lg:max-h-none",
                expanded ? "h-[48svh] min-h-72" : "h-[27svh] min-h-44 max-h-56",
              )}
            />
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-label={expanded ? t("collapsePreview") : t("expandPreview")}
              title={expanded ? t("collapsePreview") : t("expandPreview")}
              className="absolute right-2 bottom-2 inline-flex size-8 items-center justify-center rounded-md border border-foreground/15 bg-background/90 text-foreground shadow-xs backdrop-blur-xs lg:hidden"
            >
              {expanded ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
            </button>
            <p className="mt-2 hidden text-sm text-muted-foreground lg:block">
              {texts.length > 0 || imgCount > 0 ? t("dragHint") : t("emptyHint")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
