import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CopyButton } from "@/components/store/copy-button";
import { PaymentReferenceForm } from "@/components/store/payment-reference-form";
import { Link } from "@/i18n/navigation";
import { prenomDe } from "@/lib/compte";
import { formatDate, formatMoment, formatPrice } from "@/lib/format";
import type { CommandeVisible } from "@/lib/order-access";
import { isMobileMoney, merchantNumber, OPERATOR_NAME, paymentState, type MerchantNumbers } from "@/lib/payment";
import { jourPromis } from "@/lib/suivi";
import { cn } from "@/lib/utils";

export const lienAide = (chunks: ReactNode) => (
  <Link href="/help#ecrire" className="font-[650] underline underline-offset-4 hover:decoration-2">
    {chunks}
  </Link>
);

/** Une donnée à recopier dans l'application de Mobile Money : en grand, avec son bouton de copie. */
function ACopier({ titre, valeur, copie, bouton }: { titre: string; valeur: string; copie: string; bouton: string }) {
  return (
    <>
      <dt>{titre}</dt>
      <dd className="flex flex-wrap items-center justify-between gap-x-2">
        <span className="text-[1.375rem] @min-[17rem]:text-[1.625rem] font-extrabold tracking-[-0.02em] whitespace-nowrap tabular-nums">{valeur}</span>
        <CopyButton value={copie} label={bouton} />
      </dd>
    </>
  );
}

/**
 * Carte blanche d'une commande en attente : la somme, à qui l'envoyer, avec quelle référence, et la date promise. Payée au
 * livreur, elle dit combien préparer. Sert à la confirmation et au suivi. `rappel` : dire de garder le numéro.
 */
export function CartePaiement({ order, settings, rappel = false, children }: { order: CommandeVisible; settings: MerchantNumbers & { currency: string; mobileMoneyName: string }; rappel?: boolean; children?: ReactNode }) {
  const t = useTranslations("order.pay");
  const to = useTranslations("order");
  const locale = useLocale();
  const amount = formatPrice(order.totalCents, settings.currency, locale);
  const custom = order.items.some((i) => i.customization) ? "yes" : "no";
  const operator = isMobileMoney(order.paymentMethod) ? OPERATOR_NAME[order.paymentMethod] : null;
  const numero = merchantNumber(order.paymentMethod, settings);
  const reference = paymentState(order) === "declared" ? order.paymentReference : null;
  const jour = jourPromis(order);
  const date = jour && formatDate(jour, locale, "weekday");

  return (
    <section aria-labelledby="paiement-titre" className="max-w-140 rounded-[32px] [--ring:#111111] bg-white px-5.5 pt-6.5 pb-6.5 text-foreground lg:rounded-[44px] lg:px-10 lg:py-8.5">
      <h2 id="paiement-titre" className="display text-[1.9375rem] break-words lg:text-[2.75rem]">
        {operator ? (reference ? t("checkTitle", { amount, operator }) : t("title", { amount })) : t("codTitle", { amount })}
      </h2>
      <p className="mt-3.5 mb-4.5 text-[1.0625rem] leading-normal break-words lg:text-lg">
        {!operator
          ? t("codLead", { custom })
          : reference
            ? t("checkLead", { reference, date: formatMoment(order.paymentDeclaredAt ?? order.createdAt, locale, "day"), custom })
            : numero
              ? t("lead", { operator, custom })
              : t.rich("noNumber", { operator, ecrire: lienAide })}
      </p>
      {/* Libellés à côté des valeurs dès que la carte le permet, quelle que soit la largeur de l'écran. */}
      <div className="@container">
        <dl
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] gap-0.75 *:min-w-0 [&_dd]:break-words",
            operator
              ? "@min-[26rem]:grid-cols-[auto_minmax(0,1fr)] @min-[26rem]:items-center @min-[26rem]:gap-x-5.5 @min-[26rem]:gap-y-1.5 @min-[26rem]:text-lg"
              : "text-lg @min-[17rem]:grid-cols-[auto_minmax(0,1fr)] @min-[17rem]:items-baseline @min-[17rem]:gap-x-5.5 @min-[17rem]:gap-y-1.5",
          )}
        >
          {operator && numero && (
            <>
              <ACopier titre={t("number")} valeur={numero} copie={numero.replace(/\s/g, "")} bouton={t("copyNumber")} />
              {settings.mobileMoneyName.trim() && (
                <>
                  <dt>{t("holder")}</dt>
                  <dd className="font-bold">{settings.mobileMoneyName.trim()}</dd>
                </>
              )}
            </>
          )}
          {operator ? (
            <ACopier titre={t("reference")} valeur={order.number} copie={order.number} bouton={t("copyReference")} />
          ) : (
            <>
              <dt>{t("reference")}</dt>
              <dd className="text-[1.625rem] font-extrabold tracking-[-0.02em] whitespace-nowrap tabular-nums">{order.number}</dd>
            </>
          )}
          {date && (
            <>
              <dt>{order.gift ? to("homeGift", { name: prenomDe(order.fullName) }) : to("home")}</dt>
              <dd className="font-bold">{operator && !reference ? t("byIfPaid", { date }) : t("by", { date })}</dd>
            </>
          )}
        </dl>
      </div>
      {rappel && <p className="mt-4 leading-normal">{t("keep")}</p>}
      {children && <div className="mt-5.5">{children}</div>}
      {operator && (
        <details className="mt-3 -mb-2">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center font-[650] underline underline-offset-4 hover:decoration-2 [&::-webkit-details-marker]:hidden">{reference ? t("fix") : t("sent")}</summary>
          <p className="mt-1 mb-4 leading-normal">{t("sentHint")}</p>
          <div className="pb-2">
            <PaymentReferenceForm orderId={order.id} current={order.paymentReference} />
          </div>
        </details>
      )}
    </section>
  );
}
