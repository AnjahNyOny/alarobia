import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { etapesDe, momentDe, type Etape } from "@/lib/commande";
import { prenomDe } from "@/lib/compte";
import { formatDate, formatMoment, formatPrice } from "@/lib/format";
import type { CommandeVisible } from "@/lib/order-access";
import { isMobileMoney, OPERATOR_NAME } from "@/lib/payment";
import { madagascarTime } from "@/lib/shipping";
import { jourPromis, majuscule, pretVers } from "@/lib/suivi";

const pad = (n: number) => String(n).padStart(2, "0");

function Pastille({ etat }: { etat: Etape["etat"] }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="w-10 lg:w-12">
      <circle cx="20" cy="20" r="17" strokeWidth="3" className={etat === "enCours" ? "fill-jaune stroke-white" : etat === "faite" ? "fill-white stroke-white" : "fill-none stroke-white"} />
      {etat === "faite" && <path d="m12 21 6 6 11-13" strokeWidth="4" strokeLinecap="round" className="fill-none stroke-vert" />}
    </svg>
  );
}

/** Les quatre étapes d'une commande, avec les dates connues. Rien pour une commande annulée ou remboursée. */
export function Etapes({ order, currency }: { order: CommandeVisible; currency: string }) {
  const t = useTranslations("order.step");
  const to = useTranslations("order");
  const locale = useLocale();
  const etapes = etapesDe(order);
  if (etapes.length === 0) return null;
  const moment = momentDe(order);
  const perso = order.items.some((i) => i.customization);
  const recoit = prenomDe(order.fullName);
  const jour = (instant: Date) => formatMoment(instant, locale, "weekday");
  const heure = (instant: Date) => {
    const la = madagascarTime(instant);
    return majuscule(t("stamp", { date: jour(instant), h: locale === "fr" ? la.getHours() : pad(la.getHours()), m: pad(la.getMinutes()) }));
  };

  const decrire = ({ cle, etat, le }: Etape): { titre: string; texte: ReactNode } => {
    switch (cle) {
      case "commande":
        return { titre: t("ordered"), texte: le && heure(le) };
      case "paye":
        if (etat === "faite") return { titre: t("paid"), texte: le && heure(le) };
        return {
          titre: t("payment"),
          texte:
            moment === "aVerifier"
              ? t("checking", { reference: order.paymentReference ?? "" })
              : t("waiting", { amount: formatPrice(order.totalCents, currency, locale), operator: isMobileMoney(order.paymentMethod) ? OPERATOR_NAME[order.paymentMethod] : "" }),
        };
      case "fabrique": {
        if (etat === "faite") return { titre: perso ? t("made") : t("prepared"), texte: le && t("ready", { date: jour(le) }) };
        const pret = pretVers(order.items);
        return {
          titre: perso ? t("making") : t("preparing"),
          texte: etat === "aVenir" ? t("afterPayment") : pret ? t("readyBy", { date: formatDate(pret, locale, "weekday") }) : t("working"),
        };
      }
      case "enRoute": {
        if (etat === "faite") return { titre: t("onTheWay"), texte: le && t("left", { date: jour(le) }) };
        if (moment === "prete") return { titre: t("departure"), texte: t("handover") };
        const appel = order.gift ? t("callGift", { name: recoit }) : t("call");
        const suivi = etat === "enCours" && order.trackingNumber?.trim();
        return {
          titre: t("onTheWay"),
          texte: suivi ? (
            <>
              {appel}
              <br />
              {t.rich("tracking", { number: suivi, b: (chunks) => <b className="font-bold break-all">{chunks}</b> })}
            </>
          ) : (
            appel
          ),
        };
      }
      case "chezVous": {
        const titre = order.gift ? to("homeGift", { name: recoit }) : to("home");
        if (etat === "faite") return { titre, texte: le && majuscule(jour(le)) };
        const promis = jourPromis(order);
        const date = promis && formatDate(promis, locale, "weekday");
        return { titre, texte: date && (moment === "aPayer" ? to("pay.byIfPaid", { date }) : moment === "aVerifier" ? to("pay.by", { date }) : majuscule(date)) };
      }
    }
  };

  return (
    <ol>
      {etapes.map((etape) => {
        const { titre, texte } = decrire(etape);
        return (
          <li key={etape.cle} aria-current={etape.etat === "enCours" ? "step" : undefined} className="grid grid-cols-[44px_minmax(0,1fr)] gap-4.5 py-3.5 lg:grid-cols-[56px_minmax(0,1fr)]">
            <Pastille etat={etape.etat} />
            <div className="break-words">
              <b className="block text-[1.625rem] leading-[1.1] font-extrabold tracking-[-0.03em] lg:text-[2.125rem]">
                {titre}
                <span className="sr-only"> ({t(etape.etat === "faite" ? "done" : etape.etat === "enCours" ? "current" : "todo")})</span>
              </b>
              {texte && <p className="mt-0.5 text-lg leading-snug">{texte}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
