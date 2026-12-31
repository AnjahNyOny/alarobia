"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { saveSettings } from "@/actions/admin/settings";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { OPERATOR_NAME, type MobileMoney } from "@/lib/payment";
import { cn } from "@/lib/utils";
import { BigField, switchControl, Toggle } from "./product/fields";

const OPERATEURS = [
  { method: "MVOLA", numero: "mvolaNumber", ouvert: "mvolaOpen", exemple: "034 00 000 00" },
  { method: "ORANGE_MONEY", numero: "orangeMoneyNumber", ouvert: "orangeMoneyOpen", exemple: "032 00 000 00" },
  { method: "AIRTEL_MONEY", numero: "airtelMoneyNumber", ouvert: "airtelMoneyOpen", exemple: "033 00 000 00" },
] as const;
const DEVISES = ["MGA", "EUR", "USD", "CHF", "CAD"] as const;
const LANGUES = { fr: "announcement", en: "announcementEn", mg: "announcementMg" } as const;
type Langue = keyof typeof LANGUES;

export type Reglages = Record<"storeName" | "contactEmail" | "whatsappNumber" | "currency" | "mobileMoneyName" | (typeof LANGUES)[Langue] | (typeof OPERATEURS)[number]["numero"], string> &
  Record<"codOpen" | (typeof OPERATEURS)[number]["ouvert"], boolean>;

/** Une boutique neuve a tout allumé et aucun numéro : un opérateur sans numéro se montre éteint, comme à la commande. */
const comptes = (r: Reglages) =>
  Object.fromEntries(OPERATEURS.map((o) => [o.method, { numero: r[o.numero], ouvert: r[o.ouvert] && r[o.numero] !== "" }])) as Record<MobileMoney, { numero: string; ouvert: boolean }>;

function Partie({ titre, texte, children }: { titre: string; texte: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-5 border-b border-border py-8.5 md:py-11 xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-12">
      <div>
        <h2 id={id} className="display text-4xl leading-[0.95] wrap-anywhere md:text-[2.5rem]">
          {titre}
        </h2>
        <p className="mt-3 text-[1.0625rem] leading-snug">{texte}</p>
      </div>
      <div className="grid w-full max-w-160 min-w-0 grid-cols-[minmax(0,1fr)] gap-4.5">{children}</div>
    </section>
  );
}

const DEUX = "grid grid-cols-[minmax(0,1fr)] gap-4.5 md:grid-cols-2 *:min-w-0";

export function FormulaireReglages({ reglages }: { reglages: Reglages }) {
  const t = useTranslations("admin.settings");
  const [state, action] = useActionState(saveSettings, {});
  const [vu, setVu] = useState(state);
  const [moyens, setMoyens] = useState(() => comptes(reglages));
  const [titulaire, setTitulaire] = useState(reglages.mobileMoneyName);
  const [whatsapp, setWhatsapp] = useState(reglages.whatsappNumber);
  const [bandeau, setBandeau] = useState<Record<Langue, string>>({ fr: reglages.announcement, en: reglages.announcementEn, mg: reglages.announcementMg });
  const [langue, setLangue] = useState<Langue>("fr");

  // Après un enregistrement, les numéros reviennent sous leur forme nationale : celle que le client verra.
  if (state !== vu) {
    setVu(state);
    if (state.ok) {
      setMoyens(comptes(reglages));
      setWhatsapp(reglages.whatsappNumber);
    }
  }
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);

  const e = state.fieldErrors ?? {};
  const changer = (method: MobileMoney, suite: Partial<{ numero: string; ouvert: boolean }>) => setMoyens((avant) => ({ ...avant, [method]: { ...avant[method], ...suite } }));
  const sansTitulaire = !titulaire.trim() && OPERATEURS.some((o) => moyens[o.method].ouvert && moyens[o.method].numero.trim());
  const annonce = bandeau[langue].trim() || bandeau.fr.trim();
  const champ = (l: Langue) => ({
    name: LANGUES[l],
    label: t(LANGUES[l]),
    lang: l,
    maxLength: 120,
    value: bandeau[l],
    error: e[LANGUES[l]],
    onFocus: () => setLangue(l),
    onChange: (ev: { target: { value: string } }) => setBandeau((avant) => ({ ...avant, [l]: ev.target.value })),
  });

  return (
    <Form action={action}>
      <Partie titre={t("shopTitle")} texte={t("shopText")}>
        <div className={DEUX}>
          <BigField label={t("storeName")} name="storeName" defaultValue={reglages.storeName} error={e.storeName} maxLength={40} required />
          <BigField label={t("contactEmail")} name="contactEmail" type="email" defaultValue={reglages.contactEmail} error={e.contactEmail} required />
        </div>
        <BigField label={t("whatsapp")} name="whatsappNumber" type="tel" autoComplete="off" placeholder="034 00 000 00" value={whatsapp} onChange={(ev: { target: { value: string } }) => setWhatsapp(ev.target.value)} error={e.whatsappNumber} hint={t("whatsappHint")} />
      </Partie>

      <Partie titre={t("payTitle")} texte={t("payText")}>
        {OPERATEURS.map(({ method, numero, ouvert, exemple }) => {
          const moyen = moyens[method];
          const garde = !moyen.ouvert && moyen.numero.trim() !== "";
          return (
            <div key={method} className="grid grid-cols-[58px_minmax(0,1fr)] gap-4">
              {/* Calé sur le champ, sous l'étiquette : 24 px de texte, 8 d'écart, puis la moitié de la différence de hauteur. */}
              <input
                type="checkbox"
                role="switch"
                name={ouvert}
                aria-label={t("offer", { method: OPERATOR_NAME[method] })}
                checked={moyen.ouvert}
                onChange={(ev) => changer(method, { ouvert: ev.target.checked })}
                className={cn(switchControl, "mt-10")}
              />
              <BigField
                label={t("number", { operator: OPERATOR_NAME[method] })}
                name={numero}
                type="tel"
                autoComplete="off"
                placeholder={exemple}
                value={moyen.numero}
                error={e[numero]}
                hint={garde ? t("numberOff") : undefined}
                className={garde ? "[&_input]:bg-muted [&_input]:text-muted-foreground" : undefined}
                onChange={(ev: { target: { value: string } }) => {
                  const valeur = ev.target.value;
                  // Écrire un premier numéro allume le moyen ; en corriger un ne rallume pas ce que le vendeur a éteint.
                  changer(method, { numero: valeur, ...(!moyen.numero.trim() && valeur.trim() ? { ouvert: true } : {}) });
                }}
              />
            </div>
          );
        })}
        <BigField label={t("holder")} name="mobileMoneyName" autoComplete="off" maxLength={60} value={titulaire} onChange={(ev: { target: { value: string } }) => setTitulaire(ev.target.value)} error={e.mobileMoneyName} hint={sansTitulaire ? t("holderMissing") : t("holderHint")} />
        <Toggle name="codOpen" title={t("cod")} note={t("codText")} defaultChecked={reglages.codOpen} error={e.codOpen} />
      </Partie>

      <Partie titre={t("bannerTitle")} texte={t("bannerText")}>
        {/* Aperçu dans la langue du champ en cours, avec le repli sur le français de la boutique. */}
        <div aria-hidden lang={bandeau[langue].trim() ? langue : "fr"} className={cn("flex min-h-17 items-center justify-center rounded-[1.625rem] px-5 py-2 text-center font-[650] wrap-anywhere", annonce ? "bg-foreground text-background" : "border-2 border-dashed border-input text-muted-foreground")}>
          {annonce || t("bannerEmpty")}
        </div>
        <BigField {...champ("fr")} />
        <div className={DEUX}>
          <BigField {...champ("en")} hint={bandeau.en.trim() ? undefined : t("announcementFallback")} />
          <BigField {...champ("mg")} hint={bandeau.mg.trim() ? undefined : t("announcementFallback")} />
        </div>
      </Partie>

      <Partie titre={t("currencyTitle")} texte={t("currencyText")}>
        <BigField as="select" label={t("currency")} name="currency" defaultValue={reglages.currency} error={e.currency}>
          {DEVISES.map((c) => (
            <option key={c} value={c}>
              {t(`currencies.${c}`)}
            </option>
          ))}
        </BigField>
      </Partie>

      <div className="grid justify-items-start gap-4.5 pt-7.5 pb-6 xl:pl-87">
        <FormAlert state={{ error: state.error }} />
        <SubmitButton size="2xl" className="px-7.5">
          {t("save")}
        </SubmitButton>
      </div>
    </Form>
  );
}
