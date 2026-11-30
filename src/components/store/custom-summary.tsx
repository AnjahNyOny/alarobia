import { useTranslations } from "next-intl";
import type { DesignSummary } from "@/lib/customization";
import { cn } from "@/lib/utils";

/** Rappel d'une personnalisation sous le nom de l'article : face(s), texte(s), nombre d'images. */
export function CustomSummary({ custom, className }: { custom: DesignSummary; className?: string }) {
  const t = useTranslations("customizer");
  const sideText = custom.sides.length === 2 ? t("sides.both") : t(`sides.${custom.sides[0] ?? custom.side}`);
  const textParts = custom.texts.map((text) => t("summary.text", { text }));
  const imagePart =
    custom.imageCount > 1
      ? t("summary.images", { count: custom.imageCount })
      : custom.imageCount === 1 || custom.hasImage
        ? t("summary.image")
        : "";
  const parts = [sideText, ...textParts, imagePart].filter(Boolean);
  return <p className={cn("text-sm break-words text-muted-foreground", className)}>{t("summary.label", { details: parts.join(", ") })}</p>;
}
