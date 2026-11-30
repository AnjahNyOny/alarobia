"use client";

import { useState } from "react";
import { Scan } from "lucide-react";
import { useTranslations } from "next-intl";
import { Gallery } from "@/components/store/gallery";
import { cleanText, SIDES } from "@/lib/customization";
import { cn } from "@/lib/utils";
import { useCustomizer } from "./customizer-context";
import LiveObject from "./live-object";

/**
 * Colonne de gauche de la fiche d'un produit personnalisable : onglets « Photos » et « Personnaliser »,
 * puis soit la galerie, soit l'objet en direct (`live-object.tsx`) avec bascule rapide Devant / Arrière
 * et affichage optionnel des limites de la zone imprimable.
 */
export function Stage({ images, name }: { images: string[]; name: string }) {
  const { options, mode, setMode, design, setSide, setSelected, moveLayer } = useCustomizer()!;
  const t = useTranslations("customizer");
  const [showGuide, setShowGuide] = useState(false);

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
      className={cn("display-sm rounded-sm px-3.5 py-2 text-lg", mode === key ? "bg-highlight text-highlight-foreground" : "text-muted-foreground hover:text-foreground")}
    >
      {t(`tabs.${key}`)}
    </button>
  );

  const sideCount = (s: "front" | "back") =>
    design[s].texts.filter((x) => cleanText(x.text) !== "").length + design[s].images.length;

  return (
    <div className={cn("min-w-0", mode === "custom" && "sticky top-[4.5rem] z-10 -mx-4 bg-background px-4 pb-3 sm:-mx-6 sm:px-6 lg:top-20 lg:mx-0 lg:self-start lg:px-0 lg:pb-0")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={t("tabs.label")}
          className="flex gap-1.5"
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
            {SIDES.map((s) => {
              const c = sideCount(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSide(s)}
                  aria-pressed={design.side === s}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                    design.side === s ? "border-foreground bg-foreground text-background" : "border-input bg-card text-foreground hover:bg-stone",
                  )}
                >
                  <span>{t(`sides.${s}`)}</span>
                  {c > 0 && (
                    <span className={cn("rounded-full px-1.5 text-[0.6875rem] tabular-nums", design.side === s ? "bg-background/20" : "bg-muted text-muted-foreground")}>
                      {c}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowGuide((g) => !g)}
              aria-pressed={showGuide}
              title={t("zoneGuide")}
              className={cn(
                "inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-xs font-medium transition-colors",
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
          <LiveObject
            template={options.template}
            design={design}
            label={label}
            showGuide={showGuide}
            onSelect={setSelected}
            onMoveLayer={moveLayer}
            className="h-[44svh] min-h-72 rounded-sm bg-stone lg:aspect-square lg:h-auto"
          />
        )}
      </div>
    </div>
  );
}
