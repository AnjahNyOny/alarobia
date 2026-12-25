"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { placeOrder } from "@/actions/checkout";
import { Field, Form, FormAlert, SubmitButton } from "@/components/form";
import { grandBouton } from "@/components/home/section";
import { Barre, BOUTON_BARRE } from "@/components/panier/barre";
import { useCaseGardee } from "@/components/panier/case-gardee";
import { Link } from "@/i18n/navigation";
import { GIFT_MESSAGE_MAX } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { isMobileMoney, OPERATOR_NAME, type PaymentMethod } from "@/lib/payment";
import { cn } from "@/lib/utils";

/** Zone proposée au client : nom et date déjà écrits par le serveur, dans sa langue. */
export type ZoneChoice = { id: string; name: string; date: string; costCents: number };

type Defaults = Partial<Record<"fullName" | "phone" | "email" | "district" | "line2" | "senderName" | "senderPhone", string | null>>;

const BROUILLON = "brouillon-commande";
/** Ce qui ne concerne qu'un cadeau suit la case elle-même, sans attendre le JavaScript. */
const SI_CADEAU = "hidden group-has-[[name=gift]:checked]/commande:grid";
const SAUF_CADEAU = "group-has-[[name=gift]:checked]/commande:hidden";
const DEUX = "grid gap-4 sm:grid-cols-2 lg:gap-4.5";

/**
 * Coordonnées d'un compte, préremplies : elles ne sont pas celles de la personne qui reçoit un cadeau. La case les retire si
 * le client n'y a pas touché, et les remet s'il la décoche.
 */
function changerDePersonne(form: HTMLFormElement, cadeau: boolean) {
  for (const nom of ["fullName", "phone", "district", "line2"]) {
    const champ = form.elements.namedItem(nom);
    if (!(champ instanceof HTMLInputElement) || !champ.defaultValue) continue;
    if (cadeau ? champ.value === champ.defaultValue : champ.value === "") champ.value = cadeau ? "" : champ.defaultValue;
  }
  // Le brouillon de `Form` s'enregistre à chaque saisie.
  form.dispatchEvent(new Event("input", { bubbles: true }));
}

function Titre({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="display mb-4.5 text-[clamp(2rem,9.2cqw,2.875rem)] lg:text-[max(3.2cqw,2.25rem)]">
      {children}
    </h2>
  );
}

/** Une case ou un choix : la pastille à gauche, 56 px de haut au moins pour le doigt. */
function Option({ children, aside, className, ...props }: React.ComponentProps<"input"> & { aside?: ReactNode }) {
  return (
    <label className={cn("grid min-h-14 cursor-pointer py-0.75 grid-cols-[1.625rem_minmax(0,1fr)_auto] items-center gap-3.5 text-[1.0625rem] leading-[1.45]", className)}>
      <input {...props} className="m-0 size-6 accent-foreground" />
      <span className="wrap-anywhere">{children}</span>
      {aside && <b className="font-bold whitespace-nowrap tabular-nums">{aside}</b>}
    </label>
  );
}

const Erreur = ({ id, children }: { id: string; children: ReactNode }) => (
  <p id={id} role="alert" className="mt-2 font-medium text-destructive">
    {children}
  </p>
);

export function CheckoutForm({
  defaults,
  zones,
  paymentMethods,
  currency,
  baseCents,
  aFabriquer,
  haut,
  articles,
  notes,
  colle,
}: {
  defaults: Defaults;
  /** Zones de livraison actives, dans l'ordre du back-office. Jamais vide : la page ne rend pas le formulaire sans zone. */
  zones: ZoneChoice[];
  /** Moyens de paiement ouverts : les opérateurs dont le vendeur a renseigné le numéro, puis le paiement à la livraison. */
  paymentMethods: PaymentMethod[];
  currency: string;
  /** Sous-total après réduction, hors livraison. */
  baseCents: number;
  /** Au moins un article est à fabriquer. */
  aFabriquer: boolean;
  /** Titre de la page et ce qui le suit. */
  haut: ReactNode;
  /** Lignes du récapitulatif et remise, rendues par le serveur. */
  articles: ReactNode;
  /** Ce qu'il faut savoir sur la fabrication, après la date. */
  notes: ReactNode;
  /** Classes qui collent le récapitulatif en haut de l'écran s'il y tient. */
  colle: string;
}) {
  const [state, action] = useActionState(placeOrder, {});
  const locale = useLocale();
  const t = useTranslations("checkout");
  const td = useTranslations("delivery");
  const tp = useTranslations("payment");
  const tk = useTranslations("cart");
  const ta = useTranslations("address");
  const id = useId();
  const [zoneId, setZoneId] = useState(zones[0].id);
  const [choisi, setChoisi] = useState<PaymentMethod>(paymentMethods[0]);
  const [caseCadeau, setCadeau] = useCaseGardee(`${BROUILLON}-cadeau`);
  const [anonyme, setAnonyme] = useCaseGardee(`${BROUILLON}-anonyme`);
  const [sansPrix, setSansPrix] = useCaseGardee(`${BROUILLON}-sans-prix`);

  // Payé au livreur, un cadeau serait payé par la personne qui le reçoit : il n'existe pas sans Mobile Money.
  const operateurs = paymentMethods.filter(isMobileMoney);
  const cadeau = caseCadeau && operateurs.length > 0;
  const paiement = cadeau && !isMobileMoney(choisi) ? operateurs[0] : choisi;
  const zone = zones.find((z) => z.id === zoneId) ?? zones[0];
  const total = formatPrice(baseCents + zone.costCents, currency, locale);
  const prixZone = (cents: number) => (cents === 0 ? td("free") : formatPrice(cents, currency, locale));
  const mobile = isMobileMoney(paiement);
  const e = state.fieldErrors ?? {};

  return (
    <Form
      action={action}
      draftKey={BROUILLON}
      className="group/commande [&_:is(a,button,input,[role=alert])]:scroll-mt-6 [&_:is(a,button,input,[role=alert])]:scroll-mb-28 lg:[&_:is(a,button,input,[role=alert])]:scroll-mb-6"
    >
      <section data-entete="blanc" className="relative -mt-16 overflow-clip bg-white lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_38.9%]">
            <div className="px-4 pt-20 pb-10 sm:px-6 lg:pt-[max(9cqw,7rem)] lg:pr-[5.5cqw] lg:pb-22.5 lg:pl-10">
              {haut}
              <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10.5 lg:mt-13.5 lg:gap-13.5">
                <div role="group" aria-labelledby={`${id}-qui`}>
                  <Titre id={`${id}-qui`}>{t("who")}</Titre>
                  <div className={DEUX}>
                    <Field taille="grande" label={t("fullName")} name="fullName" autoComplete="name" defaultValue={defaults.fullName ?? ""} error={e.fullName} required />
                    <Field taille="grande" label={t("phone")} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="034 12 345 67" defaultValue={defaults.phone ?? ""} error={e.phone} required />
                  </div>
                  {operateurs.length > 0 && (
                    <>
                      <Option type="checkbox" name="gift" checked={cadeau} onChange={(ev) => { setCadeau(ev.target.checked); if (ev.target.form) changerDePersonne(ev.target.form, ev.target.checked); }} className="mt-3.5">
                        {t.rich("gift", { b: (texte) => <b className="font-bold">{texte}</b> })}
                      </Option>
                      <div className={cn(DEUX, SI_CADEAU, "mt-1.5")}>
                        <Field taille="grande" label={t("senderName")} name="senderName" autoComplete="given-name" defaultValue={defaults.senderName ?? ""} error={e.senderName} required={cadeau} />
                        <Field taille="grande" label={t("senderPhone")} name="senderPhone" type="tel" inputMode="tel" autoComplete="off" placeholder="034 12 345 67" defaultValue={defaults.senderPhone ?? ""} error={e.senderPhone} hint={t("senderPhoneHint")} required={cadeau} />
                      </div>
                    </>
                  )}
                  <div className={cn(DEUX, "mt-4 lg:mt-4.5")}>
                    <Field taille="grande" label={t("email")} name="email" type="email" autoComplete="email" defaultValue={defaults.email ?? ""} error={e.email} optional={ta("optional")} hint={t("emailHint")} />
                  </div>
                  {operateurs.length > 0 && (
                    <div className={cn(SI_CADEAU, "mt-4 grid-cols-[minmax(0,1fr)] lg:mt-4.5")}>
                      <Field taille="grande" as="textarea" rows={3} label={t("giftMessage")} name="giftMessage" maxLength={GIFT_MESSAGE_MAX} error={e.giftMessage} optional={ta("optional")} hint={t("giftMessageHint")} />
                      <div className="mt-2">
                        <Option type="checkbox" name="giftNoPrices" checked={sansPrix} onChange={(ev) => setSansPrix(ev.target.checked)}>
                          {t("giftNoPrices")}
                        </Option>
                        <Option type="checkbox" name="giftAnonymous" checked={anonyme} onChange={(ev) => setAnonyme(ev.target.checked)}>
                          {t("anonymous")}
                        </Option>
                      </div>
                    </div>
                  )}
                </div>

                <div role="group" aria-labelledby={`${id}-ou`}>
                  <Titre id={`${id}-ou`}>{t("where")}</Titre>
                  <fieldset className="min-w-0" aria-describedby={e.shippingZoneId ? "zone-erreur" : undefined}>
                    <legend className="sr-only">{td("legend")}</legend>
                    {zones.map((z) => (
                      <Option key={z.id} type="radio" name="shippingZoneId" value={z.id} checked={z.id === zone.id} onChange={() => setZoneId(z.id)} aside={prixZone(z.costCents)}>
                        <b className="font-bold">{z.name}</b>
                        <br />
                        {t("around", { date: z.date })}
                      </Option>
                    ))}
                  </fieldset>
                  {e.shippingZoneId && <Erreur id="zone-erreur">{e.shippingZoneId}</Erreur>}
                  <div className={cn(DEUX, "mt-4.5")}>
                    <Field taille="grande" label={t("district")} name="district" autoComplete="address-level2" defaultValue={defaults.district ?? ""} error={e.district} required />
                    <Field taille="grande" label={t("landmark")} name="line2" autoComplete="off" placeholder={t("landmarkPlaceholder")} defaultValue={defaults.line2 ?? ""} error={e.line2} optional={ta("optional")} />
                  </div>
                </div>

                <div>
                  <Titre id={`${id}-payer`}>{tp("legend")}</Titre>
                  <fieldset className="min-w-0" aria-labelledby={`${id}-payer`} aria-describedby={e.paymentMethod ? "paiement-erreur" : undefined}>
                    {(cadeau ? operateurs : paymentMethods).map((m) => (
                      <Option key={m} type="radio" name="paymentMethod" value={m} checked={paiement === m} onChange={() => setChoisi(m)} className={isMobileMoney(m) ? undefined : SAUF_CADEAU}>
                        <b className="font-bold">{isMobileMoney(m) ? OPERATOR_NAME[m] : tp("cod")}</b>
                      </Option>
                    ))}
                  </fieldset>
                  {e.paymentMethod && <Erreur id="paiement-erreur">{e.paymentMethod}</Erreur>}
                  <div className="mt-3 max-w-130 text-[1.0625rem]">
                    {operateurs.length > 0 && <p className={cn(SI_CADEAU, "mb-2")}>{t("giftPayment")}</p>}
                    <p aria-live="polite">{mobile ? (aFabriquer ? tp("mobileMoneyHint") : t("payThenPack")) : tp("codHint")}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative flex flex-col bg-lilas px-4 pt-11 pb-8 sm:px-6 lg:rounded-l-[56px] lg:px-[3.6cqw] lg:pt-[max(9.7cqw,7.5rem)] lg:pb-15">
              <div aria-hidden className="absolute inset-y-0 left-full hidden w-screen bg-lilas lg:block" />
              {/* Plus haut que l'écran, le récapitulatif s'arrête par le bas : le bouton reste sous les yeux jusqu'au bout du formulaire. */}
              <div className={cn("lg:sticky", colle)}>
                <Titre>{t("yourOrder")}</Titre>
                {articles}
                <dl className="text-[1.0625rem] tabular-nums">
                  <div className="flex justify-between gap-4 pt-4 pb-1">
                    <dt>{tk("shipping")}</dt>
                    <dd className="font-bold">{prixZone(zone.costCents)}</dd>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-1 pb-5.5">
                    <dt className="text-xl font-bold">{tk("total")}</dt>
                    <dd aria-live="polite" className="text-[2.75rem] leading-tight font-extrabold tracking-[-0.04em] whitespace-nowrap max-[359px]:text-4xl">
                      {total}
                    </dd>
                  </div>
                </dl>
                <div className="has-[[role=alert]]:mb-4 [&_[role=alert]]:bg-white [&_[role=alert]]:text-base">
                  <FormAlert state={state} />
                </div>
                <SubmitButton size="2xl" className={grandBouton(undefined, "hidden min-h-15 w-full text-[1.125rem] lg:inline-flex")}>
                  {mobile ? tp("submit", { operator: OPERATOR_NAME[paiement] }) : tp("codSubmit")}
                </SubmitButton>
                <p className="leading-[1.45] lg:mt-4">
                  <span aria-live="polite">{t(cadeau ? (aFabriquer ? "arrivalGiftMade" : "arrivalGift") : aFabriquer ? "arrivalMade" : "arrival", { date: zone.date })}</span> {notes}
                </p>
                <p className="mt-3 text-[0.9375rem]">
                  {t.rich("terms", {
                    link: (texte) => (
                      <Link href="/legal" className="underline underline-offset-4 hover:decoration-2">
                        {texte}
                      </Link>
                    ),
                  })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Barre montant={total} precision={mobile ? t("payBy", { operator: OPERATOR_NAME[paiement] }) : tp("codBy")}>
        <SubmitButton size="2xl" className={grandBouton(undefined, BOUTON_BARRE)}>
          {t("order")}
        </SubmitButton>
      </Barre>
    </Form>
  );
}
