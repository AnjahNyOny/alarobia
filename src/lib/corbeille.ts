import "server-only";
import type { Prisma } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { authSecret } from "./auth-secret";
import type { db as client } from "./db";
import type { FormState } from "./form";

/**
 * « Rétablir » après une suppression dans le back-office. La ligne supprimée n'est pas gardée en base : elle part, signée,
 * chez le vendeur qui vient de la supprimer, et revient telle quelle s'il se ravise dans l'heure. Une ligne modifiée en
 * route est refusée par la signature. Le jeton n'est pas chiffré : il ne va qu'à un administrateur, qui voyait déjà la ligne.
 */
const AUDIENCE = "corbeille";

const DATES = new Set(["createdAt", "expiresAt", "confirmedAt", "confirmSentAt", "sentAt"]);
const reviver = (key: string, value: unknown) => (DATES.has(key) && typeof value === "string" ? new Date(value) : value);

type Supprimes = {
  code: Prisma.PromoCodeGetPayload<object>;
  avis: Prisma.ReviewGetPayload<object>;
  zone: Prisma.ShippingZoneGetPayload<object>;
  rayon: Prisma.CategoryGetPayload<{ include: { translations: true } }>;
  /** Avec ses envois : sans eux, une lettre déjà reçue repartirait une seconde fois. */
  inscrit: Prisma.NewsletterSubscriberGetPayload<{ include: { deliveries: true } }>;
};
export type Genre = keyof Supprimes;
/** Résultat d'une suppression : `jeton` permet de la défaire. */
export type ActionResult = FormState & { jeton?: string };

export function mettreALaCorbeille<G extends Genre>(genre: G, ligne: Supprimes[G]): Promise<string> {
  return new SignJWT({ genre, ligne: JSON.stringify(ligne) }).setProtectedHeader({ alg: "HS256" }).setAudience(AUDIENCE).setIssuedAt().setExpirationTime("1h").sign(authSecret());
}

/** Recrée la ligne avec son identifiant. Faux si le jeton est périmé ou falsifié, ou si la place est prise (déjà rétablie, code recréé entre-temps, produit disparu). */
export async function sortirDeLaCorbeille(db: typeof client, jeton: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(jeton, authSecret(), { algorithms: ["HS256"], audience: AUDIENCE });
    const ligne = JSON.parse(String(payload.ligne), reviver);
    switch (payload.genre as Genre) {
      case "code":
        await db.promoCode.create({ data: ligne });
        return true;
      case "avis":
        await db.review.create({ data: ligne });
        return true;
      case "zone":
        await db.shippingZone.create({ data: ligne });
        return true;
      case "rayon": {
        const { translations, ...rayon } = ligne as Supprimes["rayon"];
        await db.category.create({ data: { ...rayon, translations: { create: translations.map(({ id, locale, name, description }) => ({ id, locale, name, description })) } } });
        return true;
      }
      case "inscrit": {
        const { deliveries, ...inscrit } = ligne as Supprimes["inscrit"];
        await db.newsletterSubscriber.create({ data: { ...inscrit, deliveries: { create: deliveries.map(({ issueId, sentAt, ok }) => ({ issueId, sentAt, ok })) } } });
        return true;
      }
      default:
        return false;
    }
  } catch (error) {
    // Signature, échéance, contrainte de la base : le vendeur lit la même phrase, le journal garde la cause.
    console.warn("[corbeille] rétablissement refusé", error instanceof Error ? error.message : error);
    return false;
  }
}
