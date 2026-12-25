import { formatDate } from "./format";

/**
 * Les règles de « Ce mercredi ». Deux sortes de dates s'y croisent :
 * - `WednesdayPick.date`, colonne sans heure que Prisma lit à minuit UTC : ses champs UTC sont le jour ;
 * - « aujourd'hui », tiré de `madagascarTime()` : ses champs locaux sont le jour.
 * Tout se compare en jours de la base (`jourEnBase`).
 */

const JOUR_MS = 864e5;
const SEMAINE_MS = 7 * JOUR_MS;
export const PRECEDENTS_MAX = 6;

/** Date du calendrier malgache (champs locaux) → ce jour tel qu'il est rangé en base. */
export const jourEnBase = (date: Date) => new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

/** « AAAA-MM-JJ » → ce jour tel qu'il est rangé en base ; `null` si ce jour n'existe pas. */
export function lireJour(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  // « 30 février » : selon le moteur, date invalide ou reportée en mars.
  return !Number.isNaN(date.getTime()) && ecrireJour(date) === iso ? date : null;
}

/** L'inverse : la valeur d'un champ `type="date"`. */
export const ecrireJour = (date: Date) => date.toISOString().slice(0, 10);

export const estMercredi = (date: Date) => date.getUTCDay() === 3;

/** Un choix vaut du mercredi au mardi suivant. */
export function etatDuMercredi(date: Date, aujourdhui: Date): "aVenir" | "enCours" | "passe" {
  const age = jourEnBase(aujourdhui).getTime() - date.getTime();
  return age < 0 ? "aVenir" : age < SEMAINE_MS ? "enCours" : "passe";
}

/**
 * Le choix en cours et les précédents, parmi des lignes dont le produit est visible en boutique (la requête filtre avec
 * `visibleProductWhere`). Un produit épuisé ne peut pas être le choix en cours. Les mercredis à venir ne sortent jamais d'ici.
 */
export function choixDuMercredi<L extends { date: Date; product: { stock: number } }>(lignes: readonly L[], aujourdhui: Date): { enCours: L | null; precedents: L[] } {
  const recentes = [...lignes].sort((a, b) => b.date.getTime() - a.date.getTime());
  const enEtat = (etat: ReturnType<typeof etatDuMercredi>) => recentes.filter((l) => etatDuMercredi(l.date, aujourdhui) === etat);
  return { enCours: enEtat("enCours").find((l) => l.product.stock > 0) ?? null, precedents: enEtat("passe").slice(0, PRECEDENTS_MAX) };
}

/** Le premier mercredi sans choix, aujourd'hui compris : la date proposée dans le back-office. */
export function prochainMercrediLibre(prises: readonly Date[], aujourdhui: Date): Date {
  const pris = new Set(prises.map((d) => d.getTime()));
  const debut = jourEnBase(aujourdhui);
  let jour = debut.getTime() + ((3 - debut.getUTCDay() + 7) % 7) * JOUR_MS;
  while (pris.has(jour)) jour += SEMAINE_MS;
  return new Date(jour);
}

/** Jour rangé en base → date du calendrier, pour `formatDate`. */
export const jourAffichable = (date: Date) => new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** « 16 décembre » */
export const jourEtMois = (date: Date, locale: string) => formatDate(jourAffichable(date), locale).replace(/,? \d{4}$/, "");

/** La phrase affichée en grand, dans la langue du visiteur, sinon en français ; `null` si le vendeur n'en a pas écrit. */
export function phraseDuMercredi(choix: { title: string; titleEn: string; titleMg: string }, locale: string): string | null {
  const traduite = locale === "en" ? choix.titleEn : locale === "mg" ? choix.titleMg : "";
  return traduite.trim() || choix.title.trim() || null;
}
