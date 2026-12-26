"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { parsePrintAreas } from "@/lib/print-areas";
import { MAX_SIZES, MAX_VARIANT_LABEL } from "@/lib/variants";
import { cn } from "@/lib/utils";
import { control, errorText, focusSoon, hintText, smallControl } from "./fields";
import { addSize, editSize, nextSize, type Grid } from "./stock-grid";

export type Area = { width: string; height: string };

/** Les deux mesures d'une surface imprimable. Sans largeur ni hauteur, elle est à mesurer. */
function AreaInputs({ label, area, onChange, error }: { label: string; area: Area; onChange: (patch: Partial<Area>) => void; error: boolean }) {
  const t = useTranslations("admin.product");
  // Seule la mesure fautive est signalée : celle qui manque, ou celle qui n'est pas une longueur.
  const wrong = (value: string) => (error && !(value.trim() && parsePrintAreas([{ label: "", width: value, height: value }]).ok) ? true : undefined);
  const field = (side: keyof Area, name: string) => (
    <input
      type="text"
      inputMode="decimal"
      name={name}
      maxLength={6}
      value={area[side]}
      onChange={(ev) => onChange({ [side]: ev.target.value })}
      aria-label={label ? t(`${side === "width" ? "areaWidth" : "areaHeight"}For`, { size: label }) : t(side === "width" ? "areaWidth" : "areaHeight")}
      aria-invalid={wrong(area[side])}
      aria-describedby={wrong(area[side]) && "surface-erreur"}
      className={cn(smallControl, "w-16 sm:w-18")}
    />
  );
  return (
    <div className="flex items-center gap-2 text-[1.0625rem] sm:gap-2.5">
      <input type="hidden" name="areaLabel" value={label} />
      {field("width", "areaWidth")}
      <span aria-hidden>×</span>
      {field("height", "areaHeight")}
    </div>
  );
}

/**
 * Les tailles de l'objet et, s'il se personnalise, la surface imprimable de chacune. Sans taille, une seule surface
 * vaut pour tout l'objet.
 */
export function Sizes({
  grid,
  setGrid,
  onRemove,
  printable,
  objectArea,
  setObjectArea,
  errors,
  children,
}: {
  grid: Grid;
  setGrid: (grid: Grid) => void;
  onRemove: (key: string) => void;
  printable: boolean;
  objectArea: Area;
  setObjectArea: (area: Area) => void;
  /** Message sous la liste et, quand il vient d'une ligne, son rang (`size`) ou son nom (`areaLabel`). */
  errors: { sizes?: string; size?: number; areas?: string; areaLabel?: string };
  /** Annonce d'une taille retirée. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("admin.product");
  const { sizes } = grid;
  const next = nextSize(sizes.map((s) => s.label));
  const hint = printable ? <p className={cn(hintText, "max-w-[35rem]")}>{t(sizes.length ? "areaHint" : "areaHintOne")}</p> : null;

  const add = (label: string) => {
    setGrid(addSize(grid, label));
    // Une ligne vide attend un nom : le curseur y va.
    if (!label) focusSoon("[data-size]:last-child input");
  };
  const columns = printable
    ? "grid-cols-[minmax(0,1fr)_2.75rem] min-[375px]:grid-cols-[minmax(0,1fr)_auto_2.75rem] sm:grid-cols-[11rem_minmax(0,1fr)_2.75rem]"
    : "max-w-sm grid-cols-[minmax(0,1fr)_2.75rem]";

  return (
    <div className="mt-7.5">
      <h3 id="titre-tailles" tabIndex={-1} className="font-bold">
        {t("sizes")}
      </h3>
      {sizes.length > 0 ? (
        <>
          <div aria-hidden className={cn("mt-3 hidden gap-5 border-b-2 border-foreground pb-2 sm:grid", columns)}>
            <span>{t("size")}</span>
            {printable && <span>{t("area")}</span>}
          </div>
          {printable && <p className="mt-1.5 sm:hidden">{t("area")}</p>}
          <ul aria-labelledby="titre-tailles">
            {sizes.map((s, i) => {
              const name = s.label.trim() || `#${i + 1}`;
              const refused = errors.sizes !== undefined && errors.size === i;
              return (
                <li key={s.key} data-size={s.key} className={cn("grid items-center gap-x-3 gap-y-2 border-b py-2.5 sm:gap-x-5 sm:py-2", columns)}>
                  <input
                    type="text"
                    value={s.label}
                    maxLength={MAX_VARIANT_LABEL}
                    placeholder={t("sizePlaceholder")}
                    aria-label={t("sizeN", { n: i + 1 })}
                    aria-invalid={refused || undefined}
                    aria-describedby={refused ? "tailles-erreur" : undefined}
                    onChange={(ev) => setGrid(editSize(grid, s.key, { label: ev.target.value }))}
                    className={cn(control, "h-11 rounded-[0.875rem] border-[#767676] px-3 text-[1.1875rem] font-bold")}
                  />
                  {printable && (
                    <div className="max-[374px]:order-1 max-[374px]:col-span-2">
                      <AreaInputs label={s.label.trim()} area={s} onChange={(patch) => setGrid(editSize(grid, s.key, patch))} error={errors.areas !== undefined && errors.areaLabel === s.label.replace(/\s+/g, " ").trim()} />
                    </div>
                  )}
                  <button type="button" onClick={() => onRemove(s.key)} aria-label={t("sizeRemove", { size: name })} className="grid size-11 place-items-center justify-self-end rounded-full hover:bg-muted">
                    <X className="size-5" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          {hint && <div className="mt-3">{hint}</div>}
        </>
      ) : (
        <>
          <p className="mt-1.5 max-w-[35rem] text-[1.0625rem] leading-snug">{t("sizesNone")}</p>
          {printable && (
            <div className="mt-4 grid gap-2.5">
              <p>{t("area")}</p>
              <AreaInputs label="" area={objectArea} onChange={(patch) => setObjectArea({ ...objectArea, ...patch })} error={errors.areas !== undefined} />
              {hint}
            </div>
          )}
        </>
      )}
      {errors.sizes && (
        <p id="tailles-erreur" role="alert" tabIndex={-1} className={cn(errorText, "mt-3")}>
          {errors.sizes}
        </p>
      )}
      {errors.areas && (
        <p id="surface-erreur" role="alert" tabIndex={-1} className={cn(errorText, "mt-3")}>
          {errors.areas}
        </p>
      )}
      {children}
      <div className="mt-4 flex flex-wrap gap-2.5">
        {sizes.length === 0 && (
          <Button type="button" variant="outline" size="xl" className="border-2 border-foreground font-semibold" onClick={() => setGrid(["S", "M", "L", "XL"].reduce(addSize, grid))}>
            {t("sizePreset")}
          </Button>
        )}
        <Button type="button" variant="outline" size="xl" className="border-2 border-foreground font-semibold" disabled={sizes.length >= MAX_SIZES} onClick={() => add(next ?? "")}>
          <Plus aria-hidden /> {next ? t("sizeAddNext", { size: next }) : t("sizeAdd")}
        </Button>
      </div>
    </div>
  );
}
