import { useTranslations } from "next-intl";
import type { DesignSummary } from "@/lib/customization";
import { phrasesResume, type ResumeCreation } from "@/lib/etabli/resume";
import { cn } from "@/lib/utils";

/** Personnalisation d'un article : création de L'établi, ou dessin de l'ancien outil (paniers et commandes existants). */
export type Custom = DesignSummary | ResumeCreation;

/** Cadrage de la vignette : l'aperçu d'une création est un objet détouré, à montrer en entier. */
export const thumbnailFit = (custom: Custom | null) => (custom && "format" in custom ? "object-contain p-1" : "object-cover");

/** Rappel d'une personnalisation sous le nom de l'article : faces, technique, textes, nombre de photos et de dessins. */
export function CustomSummary({ custom, className }: { custom: Custom; className?: string }) {
  const classes = cn("text-sm break-words text-muted-foreground", className);
  return "format" in custom ? <CreationSummary custom={custom} className={classes} /> : <LegacySummary custom={custom} className={classes} />;
}

function CreationSummary({ custom, className }: { custom: ResumeCreation; className: string }) {
  const t = useTranslations("creation.resume");
  return <p className={className}>{t("label", { details: phrasesResume(t as Parameters<typeof phrasesResume>[0], custom).join(", ") })}</p>;
}

function LegacySummary({ custom, className }: { custom: DesignSummary; className: string }) {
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
  return <p className={className}>{t("summary.label", { details: parts.join(", ") })}</p>;
}
