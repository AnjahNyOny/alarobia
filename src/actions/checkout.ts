"use server";

import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { redirectTo } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { CART_COOKIE, PROMO_COOKIE, designOf, getCart } from "@/lib/cart";
import { sideHasContent } from "@/lib/customization";
import { figerCreation } from "@/lib/etabli/commande";
import { availablePaymentMethods, isMobileMoney, PAYMENT_METHODS } from "@/lib/payment";
import { MAX_ORDER_CENTS, orderWithinLimit, shippingCost } from "@/lib/pricing";
import { formatPrice } from "@/lib/format";
import { aFabriquerPour, datePromise, joursDeFabrication } from "@/lib/fabrication";
import { nouveauNumero } from "@/lib/order-number";
import { madagascarTime } from "@/lib/shipping";
import { getSettings } from "@/lib/settings";
import { invalid, type FormState } from "@/lib/form";
import { getLocale, getTranslations } from "next-intl/server";
import { makeSchemas } from "@/lib/schemas";
import { adresseCourte } from "@/lib/commande";
import { consumePromo } from "@/lib/promo";
import { reserveStock, stockKey } from "@/lib/stock";
import { clientIp, createRateLimiter, withRateLimit } from "@/lib/rate-limit";
import { defaultLocale, isLocale } from "@/i18n/routing";
import { notifyOrderPlaced } from "@/lib/mail/notify";

class StockError extends Error {}
class PromoError extends Error {}

// Quarante commandes passées par adresse et par dizaine de minutes : une commande réserve du stock,
// des commandes en série pourraient vider la boutique. Les tentatives refusées (formulaire, stock) ne comptent pas.
const ordersByIp = createRateLimiter({ limit: 40, windowMs: 10 * 60_000 });

export async function placeOrder(_: FormState, formData: FormData): Promise<FormState> {
  const outcome = await withRateLimit([[ordersByIp, clientIp(await headers())]], () => createOrder(formData), (result) => typeof result === "string");
  if (outcome.limited) return { error: (await getTranslations("errors"))("rateLimited", { minutes: outcome.minutes }) };
  if (typeof outcome.value !== "string") return outcome.value;
  const orderId = outcome.value;
  // Récapitulatif au client et avis au vendeur, après la réponse : la redirection n'attend pas Gmail, et un échec
  // d'envoi est journalisé sans toucher à la commande, déjà enregistrée.
  after(() => notifyOrderPlaced(db, orderId));

  const store = await cookies();
  store.delete(CART_COOKIE);
  store.delete(PROMO_COOKIE);
  revalidatePath("/", "layout");
  return redirectTo(`/order/${orderId}/thanks`);
}

/** Crée la commande et renvoie son identifiant, ou l'état du formulaire à réafficher. */
async function createOrder(formData: FormData): Promise<FormState | string> {
  const t = await getTranslations("errors");
  const schemas = makeSchemas(t);
  const donnees = Object.fromEntries(formData);
  const choix = z
    .object({ shippingZoneId: z.string(t("zoneRequired")).min(1, t("zoneRequired")), paymentMethod: z.enum(PAYMENT_METHODS, t("paymentUnavailable")) })
    .safeParse(donnees);
  const client = schemas.order.safeParse(donnees);
  if (!client.success || !choix.success)
    // Les deux lectures ensemble : toutes les erreurs du formulaire sont montrées en une fois.
    return invalid(new z.ZodError([...(client.error?.issues ?? []), ...(choix.error?.issues ?? [])]), t("formInvalid"));
  const { shippingZoneId, paymentMethod } = choix.data;
  const { email, gift, giftAnonymous, giftMessage, giftNoPrices, senderName, senderPhone, fullName, phone, district, line2 } = client.data;
  // Payé au livreur, un cadeau serait payé par la personne qui le reçoit.
  if (gift && !isMobileMoney(paymentMethod)) return { error: t("formInvalid"), fieldErrors: { paymentMethod: t("giftPayment") } };

  const [user, cart, settings, locale] = await Promise.all([getUser(), getCart(), getSettings(), getLocale()]);
  if (cart.lines.length === 0) return { error: t("cartEmpty") };
  const short = cart.lines.find((l) => l.insufficientStock);
  if (short) return { error: t("stockInsufficient", { name: short.orderName }) };

  // Le tarif vient de la zone en base, jamais du formulaire. Une zone fermée entre-temps n'est plus acceptée.
  const zone = await db.shippingZone.findFirst({ where: { id: shippingZoneId, active: true } });
  if (!availablePaymentMethods(settings).includes(paymentMethod)) return { error: t("formInvalid"), fieldErrors: { paymentMethod: t("paymentUnavailable") } };
  if (!zone) return { error: t("formInvalid"), fieldErrors: { shippingZoneId: t("zoneRequired") } };
  const shippingCents = shippingCost(zone, cart.subtotalCents - cart.discountCents, settings.freeShippingThresholdCents);
  const totalCents = cart.subtotalCents - cart.discountCents + shippingCents;
  if (!orderWithinLimit(totalCents)) return { error: t("orderTooLarge", { amount: formatPrice(MAX_ORDER_CENTS, settings.currency, locale) }) };
  const number = await nouveauNumero(async (n) => (await db.order.count({ where: { number: n } })) > 0);
  const aujourdhui = madagascarTime();
  const lignes = cart.lines.map((l) => ({ ...l, fabrication: joursDeFabrication(l.product, l.customization) }));

  let orderId: string;
  try {
    orderId = await db.$transaction(async (tx) => {
      // Décrément conditionnel : deux commandes simultanées ne peuvent pas vendre le même dernier exemplaire.
      const short = await reserveStock(tx, cart.lines.map((l) => ({ productId: l.product.id, variantId: l.variant?.id ?? null, quantity: l.quantity })));
      if (short) {
        const line = cart.lines.find((l) => stockKey({ productId: l.product.id, variantId: l.variant?.id }) === short);
        throw new StockError(line?.orderName ?? "");
      }
      // Même principe pour le code promo : épuisé, expiré ou coupé depuis la validation du panier, il annule tout (stock compris).
      if (cart.promo && !(await consumePromo(tx, cart.promo.code))) throw new PromoError(cart.promo.code);
      // L'adresse d'un cadeau n'est pas celle du client. La sienne n'est réécrite que s'il l'a changée : la forme longue de son
      // compte (lot, ville, province) est gardée tant que les deux champs de la commande la redisent.
      if (user && !gift) {
        const connue = await tx.address.findUnique({ where: { userId: user.id } });
        const courte = connue && adresseCourte(connue);
        const lieu = courte && courte.quartier === district && courte.repere === line2 ? {} : { line1: "", line2: line2 || null, district, city: "", province: "", postalCode: "" };
        await tx.address.upsert({
          where: { userId: user.id },
          update: { fullName, phone, ...lieu },
          create: { userId: user.id, fullName, phone, line1: "", line2: line2 || null, district, city: "" },
        });
      }
      const order = await tx.order.create({
        data: {
          number,
          userId: user?.id,
          email,
          // Toujours « en attente » : le Mobile Money est confirmé par le vendeur après vérification, la livraison se paie au livreur.
          status: "PENDING",
          paymentMethod,
          shippingZone: zone.name,
          estimatedDelivery: datePromise(aujourdhui, lignes, zone),
          subtotalCents: cart.subtotalCents,
          discountCents: cart.discountCents,
          shippingCents,
          totalCents,
          promoCode: cart.promo?.code,
          fullName,
          phone,
          district,
          line2: line2 || null,
          // Le formulaire ne demande plus que le quartier ou la ville et un repère : ces deux colonnes servent aux anciennes commandes.
          line1: "",
          city: "",
          gift,
          giftAnonymous,
          giftMessage,
          giftNoPrices,
          senderName,
          senderPhone,
          // Langue des e-mails qui suivront la commande : celle de la page où le client l'a passée.
          locale: isLocale(locale) ? locale : defaultLocale,
          items: {
            create: lignes.map((l) => {
              const design = l.customization && !l.etabli ? designOf(l.customization) : null;
              const hasFront = design ? sideHasContent(design.front) : false;
              const hasBack = design ? sideHasContent(design.back) : false;
              const printFront = hasFront ? l.customization?.print ?? null : null;
              const printBack = hasBack ? (hasFront ? l.customization?.printBack ?? null : l.customization?.print ?? null) : null;
              return {
                productId: l.product.id,
                variantId: l.variant?.id ?? null,
                variantLabel: l.variantLabel,
                variantColor: l.variantColor,
                name: l.product.name,
                imageUrl: l.image,
                priceCents: l.unitCents,
                quantity: l.quantity,
                makeBy: aFabriquerPour(aujourdhui, l.fabrication),
                // Copie figée : la commande ne dépend plus de la personnalisation ni du produit, qui peuvent changer.
                customization:
                  l.customization && l.etabli
                    ? figerCreation({
                        template: l.product.customTemplate,
                        creation: l.etabli.creation,
                        surface: l.etabli.surface,
                        fil: l.etabli.fil,
                        print: l.customization.print,
                        printBack: l.customization.printBack,
                        previewBack: l.customization.previewBack,
                      })
                    : l.customization && design
                    ? JSON.stringify({
                        template: l.product.customTemplate,
                        ...design,
                        ...(printFront && { printFront }),
                        ...(printBack && { printBack }),
                        ...(l.customization.previewBack && { previewBack: l.customization.previewBack }),
                      })
                    : null,
                printUrl: l.customization?.print ? `/uploads/${l.customization.print}` : null,
              };
            }),
          },
        },
      });
      // Une personnalisation commandée n'est plus jamais nettoyée : ses fichiers servent au vendeur.
      const ordered = cart.lines.flatMap((l) => (l.customization ? [l.customization.id] : []));
      if (ordered.length) await tx.customization.updateMany({ where: { id: { in: ordered }, orderedAt: null }, data: { orderedAt: new Date() } });
      return order.id;
    });
  } catch (e) {
    if (e instanceof StockError) return { error: t("justSold", { name: e.message }) };
    if (e instanceof PromoError) {
      // Le code est retiré : le panier se réaffiche sans la remise, que le client vérifie avant de valider à nouveau.
      (await cookies()).delete(PROMO_COOKIE);
      revalidatePath("/", "layout");
      return { error: t("promoNoLongerValid", { code: e.message }) };
    }
    throw e;
  }
  return orderId;
}
