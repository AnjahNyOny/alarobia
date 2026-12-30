/**
 * Techniques de fabrication d'un objet personnalisé : impression, broderie, tressage. Le vendeur règle sur la fiche
 * produit celles qu'il propose, leur prix et leurs jours de fabrication ; L'établi, la commande et l'atelier les lisent ici.
 * Fonctions pures, partagées par le navigateur et le serveur.
 */
import { MAX_ORDER_CENTS } from "./constants";
import type { Template } from "./customization";
import { parseAmountToCents } from "./format";

export const TECHNIQUES = ["impression", "broderie", "tressage"] as const;
export type Technique = (typeof TECHNIQUES)[number];

/** Objets en tissu : les seuls qui se brodent (décision du propriétaire, 24/12/2026). */
const TEXTILES: readonly Template[] = ["tshirt", "short", "hoodie", "polo", "babybody", "totebag", "cap", "cushion", "apron", "drawstring", "backpack", "loosetshirt", "crewneck", "buckethat", "beanie", "pouch", "blanket", "kidstshirt", "longpolo"];
export const canEmbroider = (template: string) => TEXTILES.some((t) => t === template);

/** Au-delà de la surface de fil comprise, le prix monte par tranche commencée de cette taille. */
export const THREAD_STEP_CM2 = 100;
export const MAX_MAKING_DAYS = 60;
export const MAX_THREAD_AREA_CM2 = 10_000;
export const MAX_THREAD_COLORS = 20;

export type Days = { minDays: number; maxDays: number };
/** `cents` : supplément par face pour l'impression et la broderie, une seule fois pour le tressage. */
export type Making = Days & { cents: number };
export type Embroidery = Making & {
  /** Surface de fil et couleurs comprises dans `cents`. */
  areaCm2: number;
  colors: number;
  /** Supplément par tranche de `THREAD_STEP_CM2` commencée, et par couleur, au-delà. */
  areaCents: number;
  colorCents: number;
};
/** Une technique que le vendeur ne propose pas sur cet objet vaut null. */
export type Techniques = { impression: Making | null; broderie: Embroidery | null; tressage: Making | null };

/** Colonnes de `Product` où sont rangés ces réglages. */
export type TechniqueFields = {
  customSurchargeCents: number;
  customPrint: boolean;
  customPrintMinDays: number;
  customPrintMaxDays: number;
  customEmbroidery: boolean;
  customEmbroideryCents: number;
  customEmbroideryMinDays: number;
  customEmbroideryMaxDays: number;
  customThreadAreaCm2: number;
  customThreadColors: number;
  customThreadAreaCents: number;
  customThreadColorCents: number;
  customWeaving: boolean;
  customWeavingCents: number | null;
  customWeavingMinDays: number;
  customWeavingMaxDays: number;
};

/** Techniques proposées sur un produit ; aucune s'il n'est pas personnalisable. */
export function techniquesOf(p: TechniqueFields & { customTemplate: string }): Techniques {
  if (!p.customTemplate) return { impression: null, broderie: null, tressage: null };
  return {
    impression: p.customPrint ? { cents: p.customSurchargeCents, minDays: p.customPrintMinDays, maxDays: p.customPrintMaxDays } : null,
    broderie:
      p.customEmbroidery && canEmbroider(p.customTemplate)
        ? {
            cents: p.customEmbroideryCents,
            minDays: p.customEmbroideryMinDays,
            maxDays: p.customEmbroideryMaxDays,
            areaCm2: p.customThreadAreaCm2,
            colors: p.customThreadColors,
            areaCents: p.customThreadAreaCents,
            colorCents: p.customThreadColorCents,
          }
        : null,
    // Sans prix propre, le tressage coûte une impression.
    tressage: p.customWeaving ? { cents: p.customWeavingCents ?? p.customSurchargeCents, minDays: p.customWeavingMinDays, maxDays: p.customWeavingMaxDays } : null,
  };
}

/** Prix d'une face brodée : le minimum, puis chaque tranche de fil commencée et chaque couleur en plus. */
export function embroideryCents(b: Omit<Embroidery, keyof Days>, face: { areaCm2: number; colors: number }): number {
  const steps = Math.ceil(Math.max(0, face.areaCm2 - b.areaCm2) / THREAD_STEP_CM2);
  return b.cents + steps * b.areaCents + Math.max(0, face.colors - b.colors) * b.colorCents;
}

/** Jours de fabrication d'une pièce : ceux de la technique la plus longue parmi celles employées ; 0 sans personnalisation. */
export function makingDays(techniques: Techniques, used: readonly Technique[]): Days {
  const days = used.flatMap((t) => techniques[t] ?? []);
  return { minDays: Math.max(0, ...days.map((d) => d.minDays)), maxDays: Math.max(0, ...days.map((d) => d.maxDays)) };
}

/** Lit « 1 », « 2 à 3 », « 2-3 » ou « 2 to 3 » ; null si ce n'est pas un nombre de jours. */
export function parseDays(raw: string): Days | null {
  const m = /^\s*(\d{1,3})(?:\s*(?:[^\d\s.,]+|\s)\s*(\d{1,3}))?\s*$/.exec(raw);
  if (!m) return null;
  const minDays = Number(m[1]);
  const maxDays = m[2] === undefined ? minDays : Number(m[2]);
  return minDays <= maxDays && maxDays <= MAX_MAKING_DAYS ? { minDays, maxDays } : null;
}

export const TECHNIQUE_INPUTS = [
  "customPrintDays",
  "customEmbroideryPrice",
  "customEmbroideryDays",
  "customThreadArea",
  "customThreadColors",
  "customThreadAreaPrice",
  "customThreadColorPrice",
  "customWeavingPrice",
  "customWeavingDays",
] as const;
export type TechniqueInput = (typeof TECHNIQUE_INPUTS)[number];
export type TechniqueError = "days" | "surcharge" | "surchargeTooHigh" | "threadArea" | "threadColors" | "noTechnique";

type TechniqueData = Partial<Omit<TechniqueFields, "customSurchargeCents">>;

/**
 * Valide les techniques saisies dans le back-office (champs bruts du formulaire). Une technique coupée n'écrit que son
 * interrupteur : ses réglages sont gardés pour une réactivation. Le prix de l'impression est validé avec le reste de la
 * personnalisation (`parseCustomSettings`).
 */
export function parseTechniques(
  input: { template: string; print: boolean; embroidery: boolean; weaving: boolean } & Record<TechniqueInput, string>,
  priceCents: number,
): { ok: true; data: TechniqueData } | { ok: false; errors: Partial<Record<TechniqueInput | "customTechniques", TechniqueError>> } {
  if (input.template === "") return { ok: true, data: {} };
  const errors: Partial<Record<TechniqueInput | "customTechniques", TechniqueError>> = {};
  const base = Number.isFinite(priceCents) ? priceCents : 0;

  const days = (field: TechniqueInput): Days => {
    const parsed = parseDays(input[field]);
    if (!parsed) errors[field] = "days";
    return parsed ?? { minDays: 0, maxDays: 0 };
  };
  const cents = (field: TechniqueInput): number => {
    // Un champ vide n'est pas un prix de zéro : la broderie serait offerte par oubli.
    const value = input[field].trim() === "" ? NaN : parseAmountToCents(input[field]);
    if (!Number.isInteger(value) || value < 0) errors[field] = "surcharge";
    else if (base + value > MAX_ORDER_CENTS) errors[field] = "surchargeTooHigh";
    return value;
  };
  const whole = (field: TechniqueInput, min: number, max: number, error: TechniqueError): number => {
    const raw = input[field].replace(/\s/g, "");
    const value = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!(value >= min && value <= max)) errors[field] = error;
    return value;
  };

  const embroidery = input.embroidery && canEmbroider(input.template);
  if (!input.print && !embroidery && !input.weaving) errors.customTechniques = "noTechnique";

  const data: TechniqueData = { customPrint: input.print, customEmbroidery: embroidery, customWeaving: input.weaving };
  if (input.print) {
    const d = days("customPrintDays");
    Object.assign(data, { customPrintMinDays: d.minDays, customPrintMaxDays: d.maxDays } satisfies TechniqueData);
  }
  if (embroidery) {
    const d = days("customEmbroideryDays");
    Object.assign(data, {
      customEmbroideryCents: cents("customEmbroideryPrice"),
      customEmbroideryMinDays: d.minDays,
      customEmbroideryMaxDays: d.maxDays,
      customThreadAreaCm2: whole("customThreadArea", 0, MAX_THREAD_AREA_CM2, "threadArea"),
      customThreadColors: whole("customThreadColors", 1, MAX_THREAD_COLORS, "threadColors"),
      customThreadAreaCents: cents("customThreadAreaPrice"),
      customThreadColorCents: cents("customThreadColorPrice"),
    } satisfies TechniqueData);
  }
  if (input.weaving) {
    const d = days("customWeavingDays");
    Object.assign(data, {
      // Vide : le tressage suit le prix de l'impression.
      customWeavingCents: input.customWeavingPrice.trim() === "" ? null : cents("customWeavingPrice"),
      customWeavingMinDays: d.minDays,
      customWeavingMaxDays: d.maxDays,
    } satisfies TechniqueData);
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}
