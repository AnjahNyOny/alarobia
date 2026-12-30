import { decrireArticle } from "./etabli/commande";
import { premierMot } from "./etabli/resume";
import { formatDate, formatMoment } from "./format";
import { chasse } from "./creations/mot";
import { madagascarTime } from "./shipping";

/** Ce que l'espace client tire des commandes. Fonctions pures. */

const CREATIONS_MAX = 10;

type Article = { id: string; name: string; imageUrl: string | null; productId: string | null; customization: string | null };

export type CreationClient = {
  id: string;
  /** Premier texte de la création, à défaut le nom de l'objet. */
  titre: string;
  /** Nom de l'objet, ou `null` quand il sert déjà de titre. */
  objet: string | null;
  image: string | null;
  /** Aperçu détouré, dessiné par L'établi : montré entier, sans cadre. */
  detoure: boolean;
  productId: string | null;
};

/** Les articles personnalisés des commandes, dans l'ordre reçu (la plus récente d'abord), chaque création une seule fois. */
export function creationsDuClient(commandes: { items: Article[] }[]): CreationClient[] {
  const vues = new Set<string>();
  const creations: CreationClient[] = [];
  for (const article of commandes.flatMap((c) => c.items)) {
    if (creations.length === CREATIONS_MAX) break;
    if (!article.customization || vues.has(article.customization)) continue;
    const dessin = decrireArticle(article.customization);
    if (!dessin) continue;
    vues.add(article.customization);
    const texte = "textes" in dessin ? premierMot(dessin) : dessin.texts[0];
    creations.push({ id: article.id, titre: texte || article.name, objet: texte ? article.name : null, image: article.imageUrl, detoure: "textes" in dessin, productId: article.productId });
  }
  return creations;
}

/** Date promise d'une commande en route, tant qu'elle n'est pas passée. `maintenant` : date du calendrier malgache. */
export function livraisonAVenir({ status, estimatedDelivery: promise }: { status: string; estimatedDelivery: Date | null }, maintenant = madagascarTime()): Date | null {
  if (status !== "SHIPPED" || !promise) return null;
  const aujourdhui = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  return promise >= aujourdhui ? promise : null;
}

/** Jour et mois d'une commande à Madagascar ; l'année seulement si ce n'est pas celle en cours. */
export function dateCommande(instant: Date, locale: string, maintenant = madagascarTime()): string {
  const jour = madagascarTime(instant);
  return jour.getFullYear() === maintenant.getFullYear() ? formatDate(jour, locale, "day") : formatMoment(instant, locale);
}

export const prenomDe = (nom: string) => nom.trim().split(/\s+/)[0];

/** Un cran de sécurité : le titre est plus serré (`letter-spacing`) que le mot mesuré par `chasse`. */
const reduire = (mot: number, largeur: number, max: number, min: number) => Math.max(min, Math.min(max, Math.floor((largeur / mot) * 10) / 10));

/** Corps du « Salut Miora. », en cqw : le mot le plus long doit tenir sur une ligne (colonne de gauche sur ordinateur). */
export function corpsSalut(titre: string) {
  const mot = Math.max(...titre.split(" ").map((m) => chasse(m, 80)));
  return { telephone: reduire(mot, 91, 15.4, 8), ordinateur: reduire(mot, 50, 10.4, 3.5) };
}
