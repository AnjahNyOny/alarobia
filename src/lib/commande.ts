import { normalizePhone } from "./address";
import { isMobileMoney } from "./payment";
import { prenomDe } from "./compte";

/** Qui reçoit, qui offre, et où en est une commande. Fonctions pures. */

type Cadeau = { gift: boolean; senderName: string; senderPhone: string; fullName: string; phone: string };

/** Téléphone de la personne qui a passé la commande : c'est à elle qu'on écrit, jamais à celle qui reçoit un cadeau. */
export const telephoneClient = (o: Pick<Cadeau, "gift" | "senderPhone" | "phone">) => (o.gift && o.senderPhone ? o.senderPhone : o.phone);

/** Nom de la personne qui a passé la commande. */
export const nomClient = (o: Pick<Cadeau, "gift" | "senderName" | "fullName">) => (o.gift && o.senderName ? o.senderName : o.fullName);

export const prenomClient = (o: Pick<Cadeau, "gift" | "senderName" | "fullName">) => prenomDe(nomClient(o));

/** Le téléphone donné sur la page de suivi est celui de la commande. Pour un cadeau, seul celui qui offre retrouve la commande. */
export function memeTelephone(o: Pick<Cadeau, "gift" | "senderPhone" | "phone">, saisi: string): boolean {
  const attendu = normalizePhone(telephoneClient(o));
  return attendu !== null && attendu === normalizePhone(saisi);
}

type AdresseEnregistree = { line1: string; line2: string | null; district: string; city: string };

const joindre = (...parties: (string | null)[]) => [...new Set(parties.map((p) => p?.trim()).filter((p): p is string => !!p))].join(", ");

/** L'adresse d'un compte, ramenée aux deux champs de la commande : quartier ou ville, repère pour le livreur. */
export const adresseCourte = (a: AdresseEnregistree) => ({ quartier: joindre(a.district, a.city), repere: joindre(a.line1, a.line2) });

/**
 * Où en est une commande, pour le client :
 * - aPayer, aVerifier : Mobile Money attendu, puis référence indiquée ;
 * - fabrication : payée, ou à payer au livreur ;
 * - prete : tout est fabriqué ; enRoute, livree ; annulee, remboursee.
 */
export type Moment = "aPayer" | "aVerifier" | "fabrication" | "prete" | "enRoute" | "livree" | "annulee" | "remboursee";

type Suivie = {
  status: string;
  paymentMethod: string;
  paymentReference: string | null;
  createdAt: Date;
  paidAt: Date | null;
  readyAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
};

export function momentDe(o: Pick<Suivie, "status" | "paymentMethod" | "paymentReference" | "readyAt">): Moment {
  switch (o.status) {
    case "CANCELLED":
      return "annulee";
    case "REFUNDED":
      return "remboursee";
    case "DELIVERED":
      return "livree";
    case "SHIPPED":
      return "enRoute";
    case "PENDING":
      if (isMobileMoney(o.paymentMethod)) return o.paymentReference ? "aVerifier" : "aPayer";
  }
  return o.readyAt ? "prete" : "fabrication";
}

export type Etape = { cle: "paye" | "commande" | "fabrique" | "enRoute" | "chezVous"; etat: "faite" | "enCours" | "aVenir"; le: Date | null };

const RANG: Record<Moment, number> = { aPayer: 0, aVerifier: 0, fabrication: 1, prete: 2, enRoute: 2, livree: 4, annulee: 0, remboursee: 0 };

/**
 * Les quatre étapes du suivi ; aucune pour une commande annulée ou remboursée. La première est le paiement, ou la commande
 * elle-même quand on paie au livreur. `le` : l'instant où l'étape a été faite, s'il est connu.
 */
export function etapesDe(o: Suivie): Etape[] {
  const moment = momentDe(o);
  if (moment === "annulee" || moment === "remboursee") return [];
  const mobile = isMobileMoney(o.paymentMethod);
  const etapes: { cle: Etape["cle"]; le: Date | null }[] = [
    mobile ? { cle: "paye", le: o.paidAt } : { cle: "commande", le: o.createdAt },
    { cle: "fabrique", le: o.readyAt },
    { cle: "enRoute", le: o.shippedAt },
    { cle: "chezVous", le: o.deliveredAt },
  ];
  return etapes.map(({ cle, le }, i) => {
    const etat = i < RANG[moment] ? "faite" : i === RANG[moment] ? "enCours" : "aVenir";
    return { cle, etat, le: etat === "faite" ? le : null };
  });
}
