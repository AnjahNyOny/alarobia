"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { STOCK_COLORS, type StockColor } from "@/lib/constants";
import { COLORS } from "@/lib/customization";
import { cn } from "@/lib/utils";
import { variantText } from "@/lib/variants";
import { BigField, errorText, focusSoon, SectionTitle } from "./fields";
import { addColor, cellValue, setCell, sumOf, type Grid } from "./stock-grid";

function Dot({ color }: { color: StockColor }) {
  return <span aria-hidden className="size-4.5 shrink-0 rounded-full ring-1 ring-black/40 ring-inset" style={{ background: COLORS[color] }} />;
}

/**
 * Le stock : un seul nombre, une ligne par taille, ou un tableau couleur par taille. Chaque case envoie sa taille, sa
 * couleur et sa quantité, dans cet ordre.
 */
export function Stock({
  grid,
  setGrid,
  onRemove,
  errors,
  children,
}: {
  grid: Grid;
  setGrid: (grid: Grid) => void;
  onRemove: (color: StockColor) => void;
  /** `cell` : rang de la case refusée, couleur par couleur. */
  errors: { stock?: string; cells?: string; cell?: number };
  /** Annonce d'une couleur retirée. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("admin.product");
  const tc = useTranslations("customizer.colors");
  const sized = grid.sizes.length > 0;
  const colored = grid.colors.length > 0;
  const sizes = sized ? grid.sizes : [{ key: "", label: "" }];
  const colors = colored ? grid.colors : (["" as const]);
  const row = (color: string) => sizes.map((s) => cellValue(grid, s.key, color));
  const column = (size: string) => colors.map((c) => cellValue(grid, size, c));
  const left = STOCK_COLORS.filter((c) => !grid.colors.includes(c));
  const note = t(sized && colored ? "stockHintBoth" : sized ? "stockHintSizes" : colored ? "stockHintColors" : "stockHintOne");
  // Première colonne fixe : au-delà de quatre tailles, le tableau défile et la couleur reste sous les yeux.
  const head = "sticky left-0 z-10 bg-background text-left";
  // L'écart est dans la case, pas dans la colonne fixe, qui couvrirait l'anneau de focus.
  const gap = (i: number) => (i === 0 ? "pl-1.75 pr-0.5 sm:pr-1.75 sm:pl-5" : "px-0.5 sm:px-1.75");
  // Sur téléphone, le total d'une ligne s'écrit sous son nom : la colonne « Total » repousserait la croix hors de l'écran.
  const under = (sum: number) => <span className="block text-sm font-normal text-muted-foreground sm:hidden">{`${t("total")} ${sum}`}</span>;

  return (
    <section aria-labelledby="titre-stock">
      <SectionTitle id="titre-stock" note={note}>
        {t("stockTitle")}
      </SectionTitle>
      {!sized && !colored ? (
        <BigField
          label={t("stock")}
          name="stock"
          inputMode="numeric"
          maxLength={7}
          required
          value={cellValue(grid, "", "")}
          onChange={(ev) => setGrid(setCell(grid, "", "", ev.target.value))}
          error={errors.stock}
          className="max-w-56"
        />
      ) : (
        <div className="relative -m-1.5 w-fit max-w-[calc(100%+0.75rem)] scroll-pl-28 overflow-x-auto p-1.5">
          <table className="border-separate border-spacing-0 text-[0.9375rem] tabular-nums sm:text-[1.0625rem]">
            <thead>
              <tr className="font-bold *:border-b-2 *:border-foreground *:pb-2">
                <th scope="col" className={head}>
                  {colored ? t("color") : t("size")}
                </th>
                {sizes.map((s, i) => (
                  <th key={s.key} scope="col" className={cn("max-w-24 min-w-13 align-bottom break-words sm:min-w-16", gap(i))}>
                    {sized ? s.label.trim() || `#${i + 1}` : t("stockRow")}
                  </th>
                ))}
                {sized && (
                  <th scope="col" className="pl-3.5 text-right max-sm:hidden">
                    {t("total")}
                  </th>
                )}
                {colored && <td />}
              </tr>
            </thead>
            <tbody>
              {colors.map((color, r) => (
                <tr key={color} data-color={color} className="*:py-1 first:*:pt-2.5 last:*:pb-2.5">
                  <th scope="row" className={cn(head, "font-semibold")}>
                    <span className="flex items-center gap-2">
                      {color ? (
                        <>
                          <Dot color={color} /> {tc(color)}
                        </>
                      ) : (
                        t("stockRow")
                      )}
                    </span>
                    {sized && under(sumOf(row(color)))}
                  </th>
                  {sizes.map((s, i) => {
                    const value = cellValue(grid, s.key, color);
                    const refused = errors.cells !== undefined && errors.cell === r * sizes.length + i;
                    const label = variantText(sized ? s.label.trim() || `#${i + 1}` : "", color && tc(color));
                    return (
                      <td key={s.key} className={cn("text-center", gap(i))}>
                        <input type="hidden" name="variantLabel" value={s.label} />
                        <input type="hidden" name="variantColor" value={color} />
                        <input
                          type="text"
                          inputMode="numeric"
                          name="variantStock"
                          maxLength={7}
                          value={value}
                          onChange={(ev) => setGrid(setCell(grid, s.key, color, ev.target.value))}
                          onFocus={(ev) => ev.target.select()}
                          aria-label={t("stockFor", { label })}
                          aria-invalid={refused || undefined}
                          aria-describedby={refused ? "stock-erreur" : undefined}
                          className={cn(
                            "h-11 w-12 scroll-my-24 rounded-[0.875rem] border-2 border-[#767676] text-center text-lg font-bold aria-invalid:border-destructive sm:w-16",
                            // Rupture : le chiffre et le fond changent, le « 0 » reste lisible sans la couleur.
                            /^\s*0+\s*$/.test(value) ? "bg-[#ffe3db] text-[#a8260b]" : "bg-white",
                          )}
                        />
                      </td>
                    );
                  })}
                  {sized && <td className="pl-3.5 text-right font-bold max-sm:hidden">{sumOf(row(color))}</td>}
                  {color && (
                    <td className="pl-0.5 sm:pl-2">
                      <button type="button" onClick={() => onRemove(color)} aria-label={t("colorRemove", { color: tc(color) })} className="grid size-11 place-items-center rounded-full hover:bg-muted">
                        <X className="size-5" aria-hidden />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            {colored && (
              <tfoot>
                <tr className="font-bold *:border-t-2 *:border-foreground *:pt-3">
                  <th scope="row" className={head}>
                    {t("total")}
                    {sized && <span className="sm:hidden"> {sumOf(colors.flatMap(row))}</span>}
                  </th>
                  {sizes.map((s, i) => (
                    <td key={s.key} className={cn("text-center", gap(i))}>
                      {sumOf(column(s.key))}
                    </td>
                  ))}
                  {sized && <td className="pl-3.5 text-right max-sm:hidden">{sumOf(colors.flatMap(row))}</td>}
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {errors.cells && (
        <p id="stock-erreur" role="alert" tabIndex={-1} className={cn(errorText, "mt-3")}>
          {errors.cells}
        </p>
      )}
      {children}
      {left.length > 0 && (
        <div className="mt-6">
          <h3 id="titre-couleurs" className="font-bold">
            {t("colorAdd")}
          </h3>
          {!colored && <p className="mt-1.5 text-[1.0625rem] leading-snug">{t("colorAddHint")}</p>}
          <div role="group" aria-labelledby="titre-couleurs" className="mt-3 flex flex-wrap gap-2">
            {left.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  setGrid(addColor(grid, color));
                  // La pastille disparaît : le focus passe à la première case de sa ligne.
                  focusSoon(`[data-color="${color}"] input[type="text"]`);
                }}
                className="flex min-h-11 items-center gap-2 rounded-full bg-muted pr-4 pl-3 font-semibold hover:bg-[#e4e4e4]"
              >
                <Plus className="size-4" aria-hidden /> <Dot color={color} /> {tc(color)}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
