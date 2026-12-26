export const ORDER_STATUSES = ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuts comptés dans le chiffre d'affaires. */
export const REVENUE_STATUSES = ["PAID", "SHIPPED", "DELIVERED"];

export const PRODUCT_STATUSES = ["ACTIVE", "DRAFT", "ARCHIVED"] as const;

/**
 * Plafond d'un montant (prix d'un produit, tarif de livraison, total d'une commande) : 20 000 000 Ar.
 * Les colonnes de montant sont des entiers 32 bits ; au-delà de 21 474 836 Ar, la base refuse l'écriture.
 */
export const MAX_ORDER_CENTS = 2_000_000_000;

export const LOW_STOCK_THRESHOLD = 5;

/**
 * Les dix couleurs dans lesquelles un objet peut être tenu en stock, dans l'ordre où elles sont montrées. C'est la clé
 * qui est enregistrée (`ProductVariant.color`, `OrderItem.variantColor`) ; les teintes sont dans `COLORS`
 * (src/lib/customization.ts), les noms dans `customizer.colors`. Ici plutôt que là-bas : le panier, présent sur toutes
 * les pages, ne doit pas télécharger la personnalisation.
 */
export const STOCK_COLORS = ["blanc", "jaune", "orange", "rose", "vert", "bleu", "lilas", "vanille", "bordeaux", "noir"] as const;
export type StockColor = (typeof STOCK_COLORS)[number];
export const isStockColor = (value: unknown): value is StockColor => STOCK_COLORS.some((c) => c === value);

/** Mot recopié à la main sur la carte d'un cadeau, en caractères : il doit tenir sur la carte. */
export const GIFT_MESSAGE_MAX = 200;
