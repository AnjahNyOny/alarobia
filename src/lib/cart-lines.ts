/**
 * Lignes du panier telles qu'elles sont écrites dans le cookie : identifiant du produit, quantité et,
 * éventuellement, identifiant de la taille (`v`) et identifiant de la personnalisation (`c`).
 * Jamais de prix : ils sont relus en base. Fonctions pures ; la lecture et l'écriture du cookie sont dans `cart.ts`.
 */

export type CartEntry = { id: string; q: number; v?: string; c?: string };

export const MAX_QTY = 10;
/** Le cookie est limité à 4 Ko : trente lignes personnalisées y tiennent. */
export const MAX_LINES = 30;

// Identifiants générés par Prisma (cuid) ou par la migration (35 caractères) : lettres minuscules et chiffres.
const ID = /^[a-z0-9]{8,40}$/;

/** Clé d'une ligne : deux tailles ou deux personnalisations différentes du même produit font deux lignes distinctes. */
export function lineKey(entry: { id: string; v?: string; c?: string; q?: number }) {
  const base = entry.v ? `${entry.id}@${entry.v}` : entry.id;
  return entry.c ? `${base}:${entry.c}` : base;
}

export function parseCartEntries(raw: string | undefined): CartEntry[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const entries: CartEntry[] = [];
  for (const e of parsed) {
    if (!e || typeof e.id !== "string" || !ID.test(e.id) || !Number.isInteger(e.q) || e.q <= 0) continue;
    if (e.v !== undefined && (typeof e.v !== "string" || !ID.test(e.v))) continue;
    if (e.c !== undefined && (typeof e.c !== "string" || !ID.test(e.c))) continue;
    entries.push({ id: e.id, q: Math.min(e.q, MAX_QTY), ...(e.v && { v: e.v }), ...(e.c && { c: e.c }) });
  }
  return entries.slice(0, MAX_LINES);
}

/** Quantité d'un produit (ou d'une taille précise) dans le panier, toutes personnalisations confondues : c'est elle qu'on compare au stock. */
export function quantityOf(entries: CartEntry[], productId: string, variantId?: string) {
  return entries.reduce((sum, e) => (e.id === productId && e.v === variantId ? sum + e.q : sum), 0);
}

/**
 * Ajoute une quantité à la ligne visée, dans la limite du stock (partagé entre les lignes du même produit ou de la même taille),
 * de la quantité maximale par ligne et du nombre de lignes. `added` dit combien ont réellement été ajoutés.
 */
export function addEntry(entries: CartEntry[], target: Pick<CartEntry, "id" | "v" | "c">, quantity: number, stock: number): { entries: CartEntry[]; added: number } {
  const key = lineKey(target);
  const existing = entries.find((e) => lineKey(e) === key);
  if (!existing && entries.length >= MAX_LINES) return { entries, added: 0 };
  const added = Math.max(0, Math.min(quantity, stock - quantityOf(entries, target.id, target.v), MAX_QTY - (existing?.q ?? 0)));
  if (added === 0) return { entries, added: 0 };
  return {
    entries: existing
      ? entries.map((e) => (e === existing ? { ...e, q: e.q + added } : e))
      : [...entries, { id: target.id, q: added, ...(target.v && { v: target.v }), ...(target.c && { c: target.c }) }],
    added,
  };
}

/** Fixe la quantité d'une ligne ; zéro ou moins la retire. */
export function setEntryQuantity(entries: CartEntry[], key: string, quantity: number): CartEntry[] {
  if (quantity <= 0) return entries.filter((e) => lineKey(e) !== key);
  return entries.map((e) => (lineKey(e) === key ? { ...e, q: Math.min(Math.floor(quantity), MAX_QTY) } : e));
}
