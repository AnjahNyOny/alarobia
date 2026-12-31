import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { grandBouton, tailles } from "@/components/home/section";
import { HaronaRempli, motDuHarona, objetDuHarona } from "@/components/store/harona-rempli";
import { commandeOuRefus } from "@/components/suivi/acces";
import { CartePaiement } from "@/components/suivi/carte-paiement";
import { WhatsappCommande } from "@/components/suivi/whatsapp-commande";
import { Link } from "@/i18n/navigation";
import { redirectTo } from "@/i18n/server";
import { prenomClient } from "@/lib/commande";
import { isMobileMoney } from "@/lib/payment";
import { getSettings } from "@/lib/settings";
import { corpsMerci, formatDe, nomDuTitre } from "@/lib/suivi";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("order");
  return { title: t("metaThanks"), robots: { index: false } };
}

/** Juste après la commande : merci, et comment payer. */
export default async function ThanksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, settings, t] = await Promise.all([commandeOuRefus(id), getSettings(), getTranslations("order")]);
  // Payée, partie ou annulée, il n'y a plus rien à y faire : le suivi dit où elle en est.
  if (order.status !== "PENDING") return redirectTo(`/order/${id}`);
  const prenom = prenomClient(order);
  const nom = nomDuTitre(prenom);
  const lignes = nom ? [t("thanks"), t("thanksName", { name: nom })] : [t("thanksOnly")];
  const { telephone, ordinateur } = corpsMerci(lignes);

  return (
    <section data-entete="jaune" className="relative -mt-16 overflow-hidden bg-jaune lg:-mt-21">
      <HaronaFormes />
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className={cn("relative px-4 pt-21 sm:px-6 lg:px-10 lg:pt-32.5 lg:pb-14", isMobileMoney(order.paymentMethod) ? "lg:min-h-[max(58.75rem,65.3cqw)]" : "lg:min-h-[max(56.25rem,62.5cqw)]")}>
          <div className="relative z-8">
            <h1 className="display mb-6 text-[clamp(1.5rem,var(--telephone),7rem)] lg:mb-10 lg:text-(length:--ordinateur)" style={{ "--telephone": `${telephone}cqw`, "--ordinateur": `${ordinateur}cqw` } as CSSProperties}>
              {lignes.map((ligne) => (
                <span key={ligne} className="block">
                  {ligne}{" "}
                </span>
              ))}
            </h1>
            <CartePaiement order={order} settings={settings} rappel={!order.userId && !order.email}>
              <Link href={`/order/${id}`} className={grandBouton(undefined, "w-full")}>
                {t("follow")}
              </Link>
              {settings.whatsappNumber && (
                <div className="mt-2 -mb-2">
                  <WhatsappCommande numero={settings.whatsappNumber} commande={order.number} />
                </div>
              )}
            </CartePaiement>
          </div>
          <HaronaRempli
            objets={order.items.flatMap((i) => objetDuHarona(i.id, i.imageUrl, formatDe(i.customization)))}
            mot={motDuHarona(prenom)}
            sizes={tailles(300, "160px")}
            className="mx-auto mt-[min(41cqw,20rem)] -mb-7.5 w-[min(77cqw,24rem)] lg:absolute lg:right-[4.17cqw] lg:-bottom-[4cqw] lg:m-0 lg:w-[38.9cqw]"
          />
        </div>
      </div>
    </section>
  );
}
