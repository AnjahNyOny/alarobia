import { etatVendeur, jourCourt, seFabrique, type EtatVendeur } from "./a-fabriquer";
import { nomClient, prenomClient } from "./commande";
import { LOW_STOCK_THRESHOLD } from "./constants";
import { calendarDayKey, madagascarDayKey, weekdayName } from "./format";
import { paymentState } from "./payment";
import { madagascarInstant } from "./shipping";

/** Ce que montre l'écran « Aujourd'hui » du back-office : les commandes à remplir, les ventes, le stock bas. Fonctions pures. */

export const PERIODES = [7, 30, 90] as const;

export const periodeDe = (saisie: string | undefined): number => PERIODES.find((p) => String(p) === saisie) ?? 30;

const plusJours = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * Une période finit aujourd'hui. `premier` : son premier jour, date du calendrier malgache ; `debut` et `avant` : instants de
 * minuit à Antananarivo où commencent la période et la précédente.
 */
export function bornes(jours: number, aujourdhui: Date) {
  const premier = plusJours(aujourdhui, 1 - jours);
  return { premier, debut: madagascarInstant(premier), avant: madagascarInstant(plusJours(premier, -jours)) };
}

type Vente = { status: string; paymentMethod: string; paymentReference: string | null; createdAt: Date; totalCents: number };

/** L'argent est chez le vendeur : même règle que la fiche d'un client (`bilanClient`). */
const encaissees = <T extends Vente>(commandes: readonly T[]) => commandes.filter((c) => paymentState(c) === "received");

/** Le harona moyen se dit à 100 Ar près. */
const CENT_ARIARY = 10_000;

function totaliser(ventes: readonly Vente[]) {
  const encaisse = ventes.reduce((n, c) => n + c.totalCents, 0);
  return { encaisse, commandes: ventes.length, moyen: ventes.length ? Math.round(encaisse / ventes.length / CENT_ARIARY) * CENT_ARIARY : 0 };
}

/** Chiffres de la période et de la précédente, sur les commandes dont l'argent est reçu, au jour où elles ont été passées. */
export function bilanVentes(commandes: readonly Vente[], debut: Date) {
  const ventes = encaissees(commandes);
  return { periode: totaliser(ventes.filter((c) => c.createdAt >= debut)), precedente: totaliser(ventes.filter((c) => c.createdAt < debut)) };
}

/** Évolution en pour cent entiers ; null quand il n'y avait rien avant. */
export const evolution = (actuel: number, avant: number): number | null => (avant === 0 ? null : Math.round(((actuel - avant) / avant) * 100) || 0);

/** Une entrée par jour malgache à partir de `premier`, jours sans vente compris. */
export function joursVentes(commandes: readonly Vente[], premier: Date, jours: number): { jour: Date; cents: number; commandes: number }[] {
  const parJour = Map.groupBy(encaissees(commandes), (c) => madagascarDayKey(c.createdAt));
  return Array.from({ length: jours }, (_, i) => {
    const jour = plusJours(premier, i);
    const ventes = parJour.get(calendarDayKey(jour)) ?? [];
    return { jour, cents: ventes.reduce((n, c) => n + c.totalCents, 0), commandes: ventes.length };
  });
}

type Article = { productId: string | null; name: string; imageUrl: string | null; quantity: number; priceCents: number };

/** Produits qui rapportent le plus. Un produit supprimé depuis garde le nom et l'image qu'il avait. */
export function meilleursProduits(commandes: readonly (Vente & { items: readonly Article[] })[], nombre: number) {
  const produits = new Map<string, { cle: string; productId: string | null; nom: string; image: string | null; vendus: number; cents: number }>();
  for (const { items } of encaissees(commandes))
    for (const { productId, name, imageUrl, quantity, priceCents } of items) {
      const cle = productId ?? name;
      const p = produits.get(cle) ?? { cle, productId, nom: name, image: imageUrl, vendus: 0, cents: 0 };
      produits.set(cle, { ...p, vendus: p.vendus + quantity, cents: p.cents + quantity * priceCents });
    }
  return [...produits.values()].sort((a, b) => b.cents - a.cents).slice(0, nombre);
}

type Stock = { id: string; stock: number; variants: readonly { id: string; label: string; color: string; stock: number }[] };

/** Produits, ou tailles et couleurs d'un produit, au seuil d'alerte ou dessous, les plus bas d'abord. */
export const bientotEpuises = <T extends Stock>(produits: readonly T[]) =>
  produits
    .flatMap((produit) => (produit.variants.length > 0 ? produit.variants : [{ id: produit.id, label: "", color: "", stock: produit.stock }]).map(({ id, label, color, stock }) => ({ cle: id, produit, label, color, stock })))
    .filter((b) => b.stock <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.stock - b.stock);

type Commande = Omit<Parameters<typeof etatVendeur>[0], "items"> & {
  paymentDeclaredAt: Date | null;
  createdAt: Date;
  estimatedDelivery: Date | null;
  items: readonly { customization: string | null; madeAt: Date | null; makeBy: Date | null; quantity: number }[];
};

export type EnCours<T> = {
  commande: T;
  etat: Extract<EtatVendeur, "verifier" | "fabriquer" | "emballer">;
  /** Exemplaires qui restent à fabriquer. */
  reste: number;
  /** Date promise passée, ou fabrication qui devait être finie. */
  retard: "livraison" | "fabrication" | null;
};

/**
 * Les commandes qui attendent un geste du vendeur : d'abord les paiements à vérifier, le plus ancien en tête, puis ce qu'il
 * faut fabriquer ou emballer, par échéance de fabrication, sinon par date promise. `aujourdhui` : date du calendrier malgache.
 */
export function rangeeDuJour<T extends Commande>(commandes: readonly T[], aujourdhui: Date): EnCours<T>[] {
  const matin = plusJours(aujourdhui, 0);
  const passe = (d: Date | null) => d !== null && d < matin;
  return commandes
    .flatMap((commande): (EnCours<T> & { rang: number; le: number })[] => {
      const etat = etatVendeur(commande);
      if (etat !== "verifier" && etat !== "fabriquer" && etat !== "emballer") return [];
      if (etat === "verifier") return [{ commande, etat, reste: 0, retard: null, rang: 0, le: (commande.paymentDeclaredAt ?? commande.createdAt).getTime() }];
      const restants = commande.items.filter((i) => seFabrique(i) && !i.madeAt);
      const echeance = restants.reduce<Date | null>((tot, { makeBy }) => (makeBy && (!tot || makeBy < tot) ? makeBy : tot), null);
      const retard = passe(commande.estimatedDelivery) ? "livraison" : passe(echeance) ? "fabrication" : null;
      return [{ commande, etat, reste: restants.reduce((n, i) => n + i.quantity, 0), retard, rang: 1, le: (echeance ?? commande.estimatedDelivery)?.getTime() ?? Infinity }];
    })
    .sort((a, b) => a.rang - b.rang || (a.le === b.le ? 0 : a.le - b.le) || a.commande.createdAt.getTime() - b.commande.createdAt.getTime())
    .map(({ commande, etat, reste, retard }) => ({ commande, etat, reste, retard }));
}

type Nommee = Parameters<typeof nomClient>[0] & { id: string; number: string };

/** Comment appeler chaque commande : le prénom de qui l'a passée, son nom entier si un autre le partage, puis le numéro. */
export function nommer(commandes: readonly Nommee[]): Map<string, string> {
  const seul = (lire: (c: Nommee) => string, c: Nommee) => commandes.filter((x) => lire(x) === lire(c)).length === 1;
  return new Map(commandes.map((c) => [c.id, seul(prenomClient, c) ? prenomClient(c) : seul(nomClient, c) ? nomClient(c) : `${nomClient(c)} (${c.number})`]));
}

/** Date promise : « mercredi » dans les six jours qui viennent, « mercredi 30 » au-delà ou une fois passée. */
export function jourPromis(date: Date, aujourdhui: Date, locale: string): ReturnType<typeof jourCourt> {
  const court = jourCourt(date, aujourdhui, locale);
  return date > aujourdhui && date < plusJours(aujourdhui, 7) ? { ...court, jour: weekdayName(date, locale) } : court;
}
