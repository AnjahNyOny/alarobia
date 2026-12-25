import type { Metadata } from "next";
import { Check } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { validerHarona } from "@/actions/admin/atelier";
import { Annuler, Geste } from "@/components/admin/commande";
import { Email } from "@/components/admin/email";
import { Bande, boutonBord, boutonNoir, lienTexte } from "@/components/admin/kit";
import { Article } from "@/components/admin/order-creation";
import { Mots, Panneau } from "@/components/admin/panneau-commande";
import { Link } from "@/i18n/navigation";
import { avancement, etatVendeur, jourCourt } from "@/lib/a-fabriquer";
import { addressLines } from "@/lib/address";
import { requireAdmin } from "@/lib/auth";
import { nomClient, prenomClient, telephoneClient } from "@/lib/commande";
import { db } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { translateMail } from "@/lib/mail/translate";
import { customerMessage, notifyLocale, smsLink, whatsappLink } from "@/lib/notify-links";
import { repriseDuStock } from "@/lib/order-status";
import { isMobileMoney, OPERATOR_NAME } from "@/lib/payment";
import { siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { madagascarTime } from "@/lib/shipping";
import { jourPromis, majuscule } from "@/lib/suivi";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.order");
  return { title: t("metaTitle") };
}

const pad = (n: number) => String(n).padStart(2, "0");
const titre = "display mb-3.5 text-[2.125rem] wrap-break-word";
const texte = "text-[1.0625rem] leading-[1.45] wrap-anywhere";

const Phone = ({ number }: { number: string }) => (
  <a href={`tel:${number.replace(/\s/g, "")}`} className="relative underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-2.5 hover:underline">
    {number}
  </a>
);

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [order, { currency }, locale, t, tl, tn, tp] = await Promise.all([
    // Articles triés par identifiant : la route de téléchargement numérote les fichiers dans le même ordre.
    db.order.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" }, include: { product: true } }, user: { select: { id: true } } } }),
    getSettings(),
    getLocale(),
    getTranslations("admin.order"),
    getTranslations("admin.orders"),
    getTranslations("admin.notify"),
    getTranslations("payment"),
  ]);
  if (!order) notFound();

  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const etat = etatVendeur(order);
  const objets = avancement(order.items);
  const especes = !isMobileMoney(order.paymentMethod);
  const moyen = isMobileMoney(order.paymentMethod) ? OPERATOR_NAME[order.paymentMethod] : tp("cod");
  const montant = prix(order.totalCents);
  const nom = prenomClient(order) || nomClient(order);
  const voyelle = /^[aeiouàâäéèêëîïôöùûü]/i.test(nom) ? "oui" : "non";
  const atelier = etat === "fabriquer" || etat === "emballer";
  const close = etat === "annulee" || etat === "remboursee";

  const aujourdhui = madagascarTime();
  /** Un instant, à l'heure de Madagascar : « aujourd'hui, 12 h 40 » (étapes), ou dans une phrase, « aujourd'hui à 12 h 40 ». */
  const dater = (instant: Date) => {
    const la = madagascarTime(instant);
    const { proche } = jourCourt(la, aujourdhui, locale);
    const jour = formatDate(la, locale, la.getFullYear() === aujourdhui.getFullYear() ? "day" : "long");
    const heure = { h: locale === "fr" ? la.getHours() : pad(la.getHours()), m: pad(la.getMinutes()) };
    return {
      court: majuscule(tl("stamp", { date: proche === "aujourdhui" ? tl("today") : proche === "hier" ? tl("yesterday") : jour, ...heure })),
      phrase: t("quand", { proche: proche ?? "", date: jour, ...heure }),
    };
  };

  // Tant que l'argent n'est pas là, le délai promis ne court pas ; ensuite, la date reste affichée même dépassée.
  const promise = close || etat === "livree" ? null : etat === "attendre" || etat === "verifier" ? jourPromis(order) : order.estimatedDelivery;
  const phrase = [t("phrase", { number: order.number, count: order.items.reduce((n, i) => n + i.quantity, 0) }), promise && t("promise", { date: formatDate(promise, locale, "weekday") })].filter(Boolean).join(" ");

  const partie = etat === "route" || etat === "livree";
  const paiement = especes
    ? { nom: t("etapes.paiement"), fait: etat === "livree", texte: t(etat === "livree" ? "etapes.recu" : "etapes.alaLivraison") }
    : { nom: t("etapes.paye"), fait: atelier || partie, texte: etat === "verifier" ? t("etapes.aVerifier") : etat === "attendre" ? t("etapes.pasEncore") : order.paidAt ? dater(order.paidAt).court : t("etapes.recu") };
  const suite = [
    {
      nom: t("etapes.fabrique"),
      fait: order.readyAt !== null || partie,
      texte: order.readyAt ? (partie ? dater(order.readyAt).court : t("etapes.validee")) : objets.total === 0 ? t("etapes.rien") : etat === "fabriquer" ? t("etapes.avancee", objets) : partie ? null : t("etapes.pasEncore"),
    },
    { nom: t("etapes.route"), fait: partie, texte: !partie ? t("etapes.pasEncore") : order.shippedAt && dater(order.shippedAt).court },
    { nom: t("etapes.livree"), fait: etat === "livree", texte: etat !== "livree" ? t("etapes.pasEncore") : order.deliveredAt && dater(order.deliveredAt).court },
  ];
  // À la livraison, l'argent arrive en dernier.
  const etapes = close ? [] : especes ? [...suite, paiement] : [paiement, ...suite];

  // Pour un cadeau, on écrit à la personne qui offre, jamais à celle qui reçoit. Message dans la langue de la commande.
  const telephone = telephoneClient(order);
  const contexte = { translate: translateMail, base: siteBase(), currency };
  const langue = notifyLocale(order);
  const contact = (message: string | null) => {
    const [whatsapp, sms] = [message && whatsappLink(telephone, message), message && smsLink(telephone, message)];
    if (!whatsapp || !sms) return null;
    return (
      <div className="mt-3.5 flex gap-2">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={cn(boutonNoir, "min-w-0 flex-1 px-3")}>
          {tn("whatsapp")}
          <span className="sr-only"> {tn("newTab")}</span>
        </a>
        <a href={sms} className={cn(boutonBord, "min-w-0 flex-1 px-3")}>
          {tn("sms")}
        </a>
      </div>
    );
  };
  const message = customerMessage(order, contexte);
  const relance = etat === "verifier" ? customerMessage(order, contexte, { introuvable: true }) : null;
  const bulle = (contenu: string, className: string) => (
    <blockquote lang={langue} className={cn("whitespace-pre-line wrap-anywhere", className)}>
      {contenu}
    </blockquote>
  );

  const paye = order.paidAt !== null || (especes ? etat === "livree" : order.status === "PAID" || partie);
  const stock = t(`stock.${repriseDuStock(order.status, order.items)}`);
  const aRendre = paye ? t("annuler.aPaye", { nom, montant }) : null;
  const complet = etat === "fabriquer" && objets.faits === objets.total;
  const mots =
    order.note || order.gift ? (
      <Mots note={order.note} nom={nom} voyelle={voyelle} cadeau={order.gift ? { recoit: order.fullName, anonyme: order.giftAnonymous, sansPrix: order.giftNoPrices, mot: order.giftMessage } : null} />
    ) : null;

  return (
    <>
      <Bande
        fond="jaune"
        titre={nomClient(order)}
        texte={phrase}
        retour={{ href: "/admin/orders", label: t("back") }}
        dessous={
          etapes.length > 0 && (
            <ol aria-label={t("etapes.label")} className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4.5 md:mt-6.5 md:grid-cols-[repeat(4,auto)] md:justify-between">
              {etapes.map((e) => (
                <li key={e.nom} className="flex min-w-0 items-center gap-3 text-[1.0625rem] leading-[1.2] max-[359px]:gap-2 md:text-lg">
                  <span aria-hidden className={cn("grid size-9.5 shrink-0 place-items-center rounded-full border-3 border-foreground max-[359px]:size-8", e.fait && "bg-foreground text-background")}>
                    {e.fait && <Check className="size-5" strokeWidth={3.2} />}
                  </span>
                  <span className="min-w-0 wrap-break-word">
                    <b className="font-bold">{e.nom}</b>
                    {e.fait && <span className="sr-only"> {t("etapes.faite")}</span>}
                    {e.texte && <span className="block text-[0.9375rem]">{e.texte}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )
        }
      />

      {/* Au téléphone, l'action en cours passe avant les objets ; sur ordinateur, elle ouvre la colonne de droite. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 pt-6.5 pb-8 md:pt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:gap-y-9.5 xl:grid-cols-[minmax(0,1fr)_21.875rem] xl:gap-x-14">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <Panneau
            commande={{
              id: order.id,
              etat,
              nom,
              montant,
              moyen,
              especes,
              paye,
              reference: order.paymentReference,
              passee: dater(order.createdAt).phrase,
              declaree: order.paymentDeclaredAt && dater(order.paymentDeclaredAt).phrase,
              objets,
              prete: order.readyAt !== null,
              suivi: order.trackingNumber?.trim() || null,
              compte: order.user !== null,
              stock,
              aRendre,
            }}
            mots={mots}
            relance={
              relance && (
                <>
                  {bulle(relance, "mt-1")}
                  {contact(relance)}
                </>
              )
            }
          />
        </div>

        <div className="@container min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <ul>
            {order.items.map((item) => (
              <Article key={item.id} item={item} commande={order.id} prix={prix} nom={nom} voyelle={voyelle} cocher={atelier} prete={order.readyAt !== null} />
            ))}
          </ul>
          {(complet || (etat === "emballer" && order.readyAt)) && (
            <div className="mb-6.5 lg:hidden">
              {complet ? (
                <Geste action={validerHarona.bind(null, order.id, true)} className="h-auto min-h-12 py-2 whitespace-normal">
                  {t("fabriquer.validerDe", { nom, voyelle })}
                </Geste>
              ) : (
                <p className="rounded-3xl bg-[#ddf3e8] px-5 py-4 text-[1.0625rem] font-semibold text-[#0a5a39]">{t("fabriquer.prete")}</p>
              )}
            </div>
          )}
          <dl className="border-t-2 border-foreground pt-4.5 text-[1.0625rem] tabular-nums @min-[33rem]:ml-60.5 @min-[41rem]:ml-73.5">
            {[
              [t("totaux.objets"), prix(order.subtotalCents)],
              ...(order.discountCents > 0 ? [[order.promoCode ? t("totaux.code", { code: order.promoCode }) : t("totaux.reduction"), `−${prix(order.discountCents)}`]] : []),
              [t("totaux.livraison", { zone: order.shippingZone }), order.shippingCents > 0 ? prix(order.shippingCents) : t("totaux.offerte")],
            ].map(([quoi, combien]) => (
              <div key={quoi} className="flex items-baseline justify-between gap-5 py-0.75">
                <dt className="min-w-0 wrap-anywhere">{quoi}</dt>
                <dd className="font-semibold whitespace-nowrap">{combien}</dd>
              </div>
            ))}
            <div className="flex flex-wrap items-baseline justify-between gap-x-5 py-0.75 text-[1.1875rem]">
              <dt>{t("totaux.total")}</dt>
              <dd className="ml-auto text-[2.125rem] font-extrabold tracking-[-0.035em] whitespace-nowrap">{montant}</dd>
            </div>
          </dl>
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-9.5 lg:col-start-2 lg:row-start-2">
          {message && (
            // Rien ne part d'ici : les liens ouvrent WhatsApp ou l'application SMS du vendeur, message déjà écrit.
            <section aria-labelledby="prevenir">
              <h2 id="prevenir" className={titre}>
                {tn("title", { nom })}
              </h2>
              {contact(message) ? (
                <>
                  {bulle(message, "rounded-[1.625rem_1.625rem_1.625rem_0.375rem] bg-[#f1f1f1] px-5 py-4 text-[1.0625rem] leading-[1.45]")}
                  {contact(message)}
                  <p className="mt-2.5 text-[0.9375rem] leading-[1.45] text-muted-foreground">{langue === locale ? tn("aide") : tn("language", { language: tn(`names.${langue}`) })}</p>
                </>
              ) : (
                <p className={texte}>{tn("noPhone")}</p>
              )}
            </section>
          )}

          <section aria-labelledby="livrer">
            <h2 id="livrer" className={titre}>
              {t("livrer")}
            </h2>
            <address className={cn(texte, "not-italic")}>
              <b className="block font-bold">{order.fullName}</b>
              <span className="block">
                <Phone number={order.phone} />
              </span>
              {addressLines({ ...order, phone: null })
                .filter((ligne) => ligne !== order.fullName)
                .map((ligne) => (
                  <span key={ligne} className="block">
                    {ligne}
                  </span>
                ))}
            </address>
            {!order.gift && <Client order={order} aucun={t("noEmail")} fiche={t("fiche")} />}
          </section>

          {order.gift && (
            <section aria-labelledby="offert">
              <h2 id="offert" className={titre}>
                {t("offertPar")}
              </h2>
              <p className={texte}>
                <b className="block font-bold">{nomClient(order)}</b>
                <Phone number={telephone} />
              </p>
              <Client order={order} aucun={t("noEmail")} fiche={t("fiche")} />
            </section>
          )}

          {/* Tant que l'argent n'est pas arrivé, le panneau en parle déjà. */}
          {etat !== "attendre" && etat !== "verifier" && (
            <section aria-labelledby="paiement">
              <h2 id="paiement" className={titre}>
                {t("paiement.titre")}
              </h2>
              <p className={texte}>
                {especes ? t("paiement.especes", { montant }) : t("paiement.par", { montant, moyen })}
                {order.paymentReference && <span className="block">{t("paiement.reference", { reference: order.paymentReference })}</span>}
                <span className="block">
                  {!paye ? t("paiement.pasRecu") : order.paidAt ? t(especes ? "paiement.recu" : "paiement.confirme", { quand: dater(order.paidAt).phrase }) : t(especes ? "paiement.recuSansDate" : "paiement.confirmeSansDate")}
                </span>
                <span className="block text-muted-foreground">{t("paiement.commandee", { quand: dater(order.createdAt).phrase })}</span>
              </p>
            </section>
          )}

          {(atelier || etat === "attendre" || etat === "verifier") && <Annuler id={order.id} geste="annuler" stock={stock} rembourser={aRendre} />}
        </div>
      </div>
    </>
  );
}

/** L'adresse e-mail du client et sa fiche, s'il en a. */
function Client({ order, aucun, fiche }: { order: { email: string; user: { id: string } | null }; aucun: string; fiche: string }) {
  return (
    <>
      <p className={texte}>
        {order.email ? (
          <a href={`mailto:${order.email}`} className="underline-offset-4 hover:underline">
            <Email>{order.email}</Email>
          </a>
        ) : (
          <span className="text-muted-foreground">{aucun}</span>
        )}
      </p>
      {order.user && (
        <Link href={`/admin/customers/${order.user.id}`} className={cn(lienTexte, "mt-1.5")}>
          {fiche}
        </Link>
      )}
    </>
  );
}
