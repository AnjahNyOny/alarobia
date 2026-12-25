import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { openOperators, operatorList, type PaymentSettings } from "@/lib/payment";

/** Seuil de livraison offerte, moyens de paiement réellement ouverts, retours. `seuil` : montant écrit, ou `null` s'il n'y a rien à annoncer. */
export function Conditions({ settings, seuil }: { settings: PaymentSettings; seuil: string | null }) {
  const t = useTranslations("product");
  const tp = useTranslations("payment");
  const operators = openOperators(settings);
  return (
    <>
      {seuil && <p>{t("freeFrom", { amount: seuil })}</p>}
      <p>{operators.length > 0 ? t("payMobile", { operators: tp("operators", operatorList(operators)) }) : t("payCod")}</p>
      <p>
        {t("returns")}{" "}
        <Link href="/help" className="text-foreground underline underline-offset-4">
          {t("helpLink")}
        </Link>
      </p>
    </>
  );
}
