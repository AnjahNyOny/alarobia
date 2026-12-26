import { MAX_ORDER_CENTS } from "./constants";
import type { Tx } from "./db";
import { parseAmountToCents } from "./format";

/** Ce que le code retire d'un harona à ce montant. Sert au harona comme à l'exemple du back-office. */
export function remisePromo(promo: { type: string; value: number }, subtotalCents: number): number {
  return Math.min(promo.type === "PERCENT" ? Math.round((subtotalCents * promo.value) / 100) : promo.value, subtotalCents);
}

/** Réduction saisie par le vendeur : pourcentage entier de 1 à 90, ou montant en centimes. `null` : saisie refusée. */
export function valeurPromo(type: "PERCENT" | "FIXED", saisie: string): number | null {
  const value = type === "PERCENT" ? Number(saisie.trim().replace(",", ".")) : parseAmountToCents(saisie);
  return Number.isInteger(value) && value > 0 && value <= (type === "PERCENT" ? 90 : MAX_ORDER_CENTS) ? value : null;
}

/** `fini` (date passée) et `epuise` l'emportent sur l'interrupteur : rallumer un tel code n'y changerait rien. */
export function etatPromo(promo: { active: boolean; expiresAt: Date | null; maxUses: number | null; usedCount: number }, now = new Date()): "actif" | "arrete" | "fini" | "epuise" {
  if (promo.expiresAt && promo.expiresAt < now) return "fini";
  if (promo.maxUses != null && promo.usedCount >= promo.maxUses) return "epuise";
  return promo.active ? "actif" : "arrete";
}

/**
 * Consomme une utilisation du code promo, dans la transaction de la commande. Le panier a validé le code
 * hors transaction (`evaluatePromo`) : entre-temps, d'autres commandes ont pu l'épuiser, ou le vendeur
 * l'a coupé. Toutes les conditions sont donc reprises dans l'écriture elle-même, comme pour le stock.
 * `false` : le code n'est plus valable, la commande doit être annulée.
 */
export async function consumePromo(tx: Tx, code: string, now = new Date()): Promise<boolean> {
  const { count } = await tx.promoCode.updateMany({
    where: {
      code,
      active: true,
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, { OR: [{ maxUses: null }, { usedCount: { lt: tx.promoCode.fields.maxUses } }] }],
    },
    data: { usedCount: { increment: 1 } },
  });
  return count === 1;
}
