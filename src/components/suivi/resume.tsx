import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { lien } from "@/components/account/styles";
import { WhatsappCommande } from "@/components/suivi/whatsapp-commande";
import { Link } from "@/i18n/navigation";
import { addressLines } from "@/lib/address";
import { momentDe, nomClient } from "@/lib/commande";
import { formatMoment, formatPrice } from "@/lib/format";
import type { CommandeVisible } from "@/lib/order-access";
import { isMobileMoney, OPERATOR_NAME } from "@/lib/payment";

function Bloc({ titre, lignes }: { titre: string; lignes: ReactNode[] }) {
  return (
    <div>
      <dt className="font-bold">{titre}</dt>
      {lignes.filter(Boolean).map((ligne, i) => (
        <dd key={i} className="break-words">
          {ligne}
        </dd>
      ))}
    </div>
  );
}

/** À qui, sous quel numéro et pour combien. `connecte` : le visiteur a un compte, donc la liste de ses commandes. `whatsapp` : numéro de la boutique, vide s'il n'y en a pas. */
export function Resume({ order, currency, connecte, whatsapp }: { order: CommandeVisible; currency: string; connecte: boolean; whatsapp: string }) {
  const t = useTranslations("order");
  const locale = useLocale();
  const price = (cents: number) => formatPrice(cents, currency, locale);
  const [nom, lieu, ...adresse] = addressLines(order);
  const moment = momentDe(order);
  const mobile = isMobileMoney(order.paymentMethod);
  const close = moment === "annulee" || moment === "remboursee";
  const regle = mobile ? moment !== "aPayer" && moment !== "aVerifier" : moment === "livree";
  const amount = price(order.totalCents);
  const remise = order.discountCents > 0 && (order.promoCode ? t("discountCode", { code: order.promoCode, amount: price(order.discountCents) }) : t("discount", { amount: price(order.discountCents) }));

  return (
    <div className="text-lg leading-normal">
      <dl className="grid gap-4">
        <Bloc titre={t("deliverTo")} lignes={[[nom, lieu].filter(Boolean).join(", "), ...adresse]} />
        {order.gift && <Bloc titre={t("gift")} lignes={[order.giftAnonymous ? t("giftSecret") : t("giftFrom", { name: nomClient(order) }), order.giftNoPrices && t("giftNoPrices"), order.giftMessage && <span className="whitespace-pre-line">{t("giftMessage", { message: order.giftMessage })}</span>]} />}
        <Bloc titre={t("order")} lignes={[order.number, t("placed", { date: formatMoment(order.createdAt, locale) })]} />
        <Bloc
          titre={close ? t("total") : regle ? t("paid") : t("toPay")}
          lignes={[
            close ? amount : isMobileMoney(order.paymentMethod) ? t("payBy", { amount, operator: OPERATOR_NAME[order.paymentMethod] }) : regle ? t("paidCash", { amount }) : t("payCash", { amount }),
            order.shippingCents > 0 ? t("shipping", { amount: price(order.shippingCents) }) : t("shippingFree"),
            remise,
          ]}
        />
      </dl>
      <div className="mt-3 flex flex-col items-start">
        <Link href="/help#ecrire" className={lien}>
          {t("trouble")}
        </Link>
        <WhatsappCommande numero={whatsapp} commande={order.number} />
        {connecte && (
          <Link href="/account#commandes" className={lien}>
            {t("back")}
          </Link>
        )}
      </div>
    </div>
  );
}
