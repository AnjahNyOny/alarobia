import { useTranslations } from "next-intl";
import { lien } from "@/components/account/styles";
import { LienWhatsapp } from "@/components/store/lien-whatsapp";

/** Écrire à la boutique à propos d'une commande : son numéro est déjà dans le message. */
export function WhatsappCommande({ numero, commande }: { numero: string; commande: string }) {
  const t = useTranslations("order");
  return (
    <LienWhatsapp numero={numero} message={t("whatsappMessage", { number: commande })} className={lien}>
      {t("whatsapp")}
    </LienWhatsapp>
  );
}
