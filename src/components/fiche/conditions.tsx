import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { announcedPayment, openOperators, operatorList, type PaymentSettings } from "@/lib/payment";

/** Seuil de livraison offerte, moyens de paiement réellement ouverts, retours. `seuil` : montant écrit, ou `null` s'il n'y a rien à annoncer. */
export function Conditions({ settings, seuil }: { settings: PaymentSettings; seuil: string | null }) {
  const t = useTranslations("product");
  const tp = useTranslations("payment");
  const annonce = announcedPayment(settings);
  return (
    <>
      {seuil && <p>{t("freeFrom", { amount: seuil })}</p>}
      <p>{annonce === "cod" ? t("payCod") : t(annonce === "both" ? "payMobile" : "payMobileOnly", { operators: tp("operators", operatorList(openOperators(settings))) })}</p>
      <p>
        {t("returns")}{" "}
        <Link href="/help" className="text-foreground underline underline-offset-4">
          {t("helpLink")}
        </Link>
      </p>
    </>
  );
}
