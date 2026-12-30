"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FACES, seBrode } from "@/lib/creations/faces";
import { TOUS_OBJETS } from "@/lib/creations/objets";
import { POLICES } from "@/lib/creations/polices";
import { motsPeints, POLICES_UNIVERS, UNIVERS } from "@/lib/creations/univers";
import { aUnDos, type Souci } from "@/lib/etabli/atelier";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AvisAlerte, bouton, lien, Texte } from "./commandes";
import { TITRE } from "./titre";
import { useEtabli } from "./contexte";

/** Dernier écran avant le panier : chaque mot tel qu'il sera fabriqué, l'objet, la date et le prix ligne par ligne. */
export function Relecture({ soucis }: { soucis: readonly Souci[] }) {
  const t = useTranslations("etabli.relire");
  const mots = useTranslations("etabli");
  const couleurs = useTranslations("customizer.colors");
  const locale = useLocale();
  const { etat, agir, produit, taille, creation, livreLe } = useEtabli();
  type Mot = { mot: string; famille: string; graisse: number; enseigne: boolean };
  const textes: Mot[] = FACES.flatMap((f) =>
    creation[f].calques
      .filter((c) => c.type === "texte" || c.type === "univers")
      .sort((a, b) => a.y - b.y)
      .flatMap((c): Mot[] => {
        if (c.type === "texte") return [{ mot: c.texte, ...POLICES[c.police], enseigne: c.police === "enseigne" }];
        // Un design : tous ses mots, le prénom en japonais compris, chacun dans son écriture.
        const { textes: ecrits, derives = [] } = UNIVERS[c.design];
        const mots = motsPeints(c.design, c.textes);
        return [...ecrits.map((x, i) => [x, mots.textes[i]] as const), ...derives.map((x, i) => [x, mots.derives[i]] as const)].flatMap(([x, mot]) => (mot ? [{ mot, ...POLICES_UNIVERS[x.police], enseigne: false }] : []));
      }),
  );
  const [devant, dos] = [creation.devant.calques.length > 0, creation.dos.calques.length > 0];
  const pose = devant || dos;
  // Brodé : photos et designs sont imprimés, une création qui n'a que cela ne porte aucun fil.
  const brode = FACES.some((f) => creation[f].broderie && creation[f].calques.some(seBrode));
  const fait = mots(`technique.${brode ? "broderie" : pose ? "impression" : "tressage"}`);
  const fabrication = devant && dos ? t("deuxFaces", { fait }) : dos ? t("dosSeul", { fait }) : devant && aUnDos(produit) ? t("devantSeul", { fait }) : fait;
  const lignes: { nom: string; valeur: ReactNode; vers?: "objet" | "tressage" | "taille" }[] = [
    { nom: t("objet"), valeur: `${produit.nom}${TOUS_OBJETS[produit.objet].fixe || produit.couleurs.length < 2 ? "" : `, ${couleurs(creation.couleur as "blanc").toLowerCase()}`}`, vers: "objet" },
    ...(creation.tressage ? [{ nom: t("tressage"), valeur: t("tressageValeur", { nom: mots(`tressage.${creation.tressage}`) }), vers: "tressage" as const }] : []),
    { nom: t("fabrication"), valeur: fabrication },
    taille ? { nom: t("taille"), valeur: t("tailleValeur", { taille, n: etat.quantite }), vers: "taille" } : { nom: t("quantite"), valeur: etat.quantite, vers: "taille" },
    ...(livreLe ? [{ nom: t("chezVous"), valeur: t("vers", { date: formatDate(livreLe, locale, "weekday") }) }] : []),
  ];
  return (
    <>
      <h2 className={cn(TITRE, "mb-2.5 text-[2.375rem] lg:text-[3.125rem]")}>{t("titre")}</h2>
      <Texte>{textes.length > 0 ? t("lead", { fait: brode ? "brode" : "imprime" }) : t("leadSans")}</Texte>
      {soucis.map(({ face, id, alerte }) => (
        <AvisAlerte
          key={`${face} ${id}`}
          alerte={{ ...alerte, remedes: [{ cle: "recentrer" }] }}
          className="mt-4.5"
          remede={() => (
            <button key="corriger" type="button" className={bouton(true, "min-h-11 px-4.5 lg:min-h-12 lg:px-5.5")} onClick={() => agir({ type: "corriger", face, id })}>
              {t("corriger")}
            </button>
          )}
        />
      ))}
      {textes.length > 0 && (
        <div className="mt-5.5 mb-2">
          {textes.map(({ mot, famille, graisse, enseigne }, i) => (
            <p key={i} className={cn("text-[1.75rem] leading-[1.35] [overflow-wrap:anywhere] lg:text-[2.125rem]", enseigne && "font-sans [font-stretch:75%]")} style={{ fontWeight: graisse, ...(!enseigne && { fontFamily: `"${famille}", sans-serif` }) }}>
              {mot}
            </p>
          ))}
        </div>
      )}
      <dl className="mt-3.5 mb-5">
        {lignes.map(({ nom, valeur, vers }) => (
          <div key={nom} className="grid min-h-11.5 grid-cols-[5.75rem_minmax(0,1fr)_auto] items-center gap-3 text-[1.0625rem] lg:grid-cols-[6.5rem_minmax(0,1fr)_auto]">
            <dt>{nom}</dt>
            <dd className="font-bold">
              {valeur}
            </dd>
            {vers && (
              <dd>
                <button type="button" className={lien} aria-label={t("changerQuoi", { quoi: nom })} onClick={() => agir({ type: "vers", onglet: vers })}>
                  {t("changer")}
                </button>
              </dd>
            )}
          </div>
        ))}
      </dl>
      <Prix />
      <Texte>{t("nonRepris")}</Texte>
    </>
  );
}

function Prix() {
  const t = useTranslations("etabli.prix");
  const locale = useLocale();
  const { devis, etat, produit, currency } = useEtabli();
  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const n = etat.quantite;
  const { broderie } = produit.techniques;
  const lignes = devis.lignes.map((l): { nom: string; plus?: boolean; cents: number } => {
    switch (l.cle) {
      case "objet":
        return { nom: produit.nom, cents: l.cents };
      case "impression":
        return { nom: t(l.photo ? "photo" : "impression", { face: l.face ?? "" }), cents: l.cents };
      case "broderie":
        return { nom: t("broderie", { face: l.face ?? "" }), cents: l.cents };
      case "tressage":
        return { nom: t("tressage"), cents: l.cents };
      case "fil":
        return { nom: t("fil", { cm2: Math.round(l.cm2) }), plus: true, cents: l.cents };
      case "couleursFil":
        return { nom: t("couleursFil", { n: l.couleurs }), plus: true, cents: l.cents };
      case "photos":
        return { nom: t("photos", { n: l.nombre }), plus: true, cents: l.cents };
    }
  });
  return (
    <div className="mb-4.5 border-t-[2.5px] border-foreground pt-4 pb-1">
      <h3 className="mb-1.5 text-[1.3125rem] font-extrabold tracking-[-0.025em]">{t(n > 1 ? "titrePiece" : "titre")}</h3>
      <dl className="text-[1.0625rem]">
        {lignes.map((l, i) => (
          <div key={i} className="flex justify-between gap-3 py-1.25">
            <dt>{l.nom}</dt>
            <dd className="font-bold whitespace-nowrap">{l.plus ? t("enPlus", { prix: prix(l.cents) }) : prix(l.cents)}</dd>
          </div>
        ))}
        {n > 1 && (
          <div className="flex justify-between gap-3 py-1.25">
            <dt>{t("pieces", { n })}</dt>
            <dd className="font-bold whitespace-nowrap">{prix(devis.unitaireCents * n)}</dd>
          </div>
        )}
      </dl>
      {broderie && devis.lignes.some((l) => l.cle === "broderie") && <Texte className="mt-2">{t("comprend", { cm2: broderie.areaCm2, n: broderie.colors })}</Texte>}
    </div>
  );
}
