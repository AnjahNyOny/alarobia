import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { validerHarona } from "@/actions/admin/atelier";
import type { EtatVendeur } from "@/lib/a-fabriquer";
import { cn } from "@/lib/utils";
import { Annuler, Avancer, Envoyer, Geste, NoterSuivi, PasRecu, TitreEtat } from "./commande";

const FONDS: Record<EtatVendeur, string> = {
  verifier: "bg-[#ffb9a6]",
  attendre: "bg-[#ffb9a6]",
  fabriquer: "bg-jaune",
  emballer: "bg-lilas",
  route: "bg-[#c9d7ff]",
  livree: "bg-[#ddf3e8]",
  annulee: "bg-[#ececec]",
  remboursee: "bg-[#ececec]",
};

export type EtatDeCommande = {
  id: string;
  etat: EtatVendeur;
  nom: string;
  montant: string;
  moyen: string;
  especes: boolean;
  /** L'argent est arrivé, par téléphone ou des mains du livreur. */
  paye: boolean;
  reference: string | null;
  /** Quand la commande a été passée, et quand sa référence a été donnée. */
  passee: string;
  declaree: string | null;
  objets: { total: number; faits: number };
  prete: boolean;
  suivi: string | null;
  /** Peut laisser un avis : il a un compte. */
  compte: boolean;
  /** Ce qu'il advient du stock, et de l'argent, si la commande est annulée. */
  stock: string;
  aRendre: string | null;
};

const para = "text-[1.0625rem] leading-[1.45] wrap-break-word";
const b = (chunks: React.ReactNode) => <b className="font-bold whitespace-nowrap">{chunks}</b>;

/** Le panneau de couleur : où en est la commande, et la seule chose à faire maintenant. */
export function Panneau({ commande: c, mots, relance }: { commande: EtatDeCommande; /** Mot du client et cadeau, avant les boutons. */ mots: React.ReactNode; /** Message à envoyer quand l'argent n'est pas arrivé. */ relance: React.ReactNode }) {
  return (
    <section aria-labelledby="commande-etat" className={cn("min-w-0 rounded-[2.5rem] p-6 md:p-7", FONDS[c.etat])}>
      <Contenu commande={c} mots={mots} relance={relance} />
    </section>
  );
}

function Contenu({ commande: c, mots, relance }: React.ComponentProps<typeof Panneau>) {
  const t = useTranslations("admin.order");
  const { id, nom, montant, moyen } = c;
  const aide = t("emballer.suiviAide", { nom });
  switch (c.etat) {
    case "verifier":
      return (
        <>
          <TitreEtat>{t("verifier.titre")}</TitreEtat>
          <p className={para}>{c.declaree ? t.rich("verifier.dit", { nom, montant, moyen, quand: c.declaree, b }) : t.rich("verifier.ditSansDate", { nom, montant, moyen, b })}</p>
          <p className="my-2.5 text-[1.875rem] leading-tight font-extrabold tracking-[-0.02em] wrap-anywhere">{c.reference}</p>
          <p className={cn(para, "mb-4.5")}>{t("verifier.regarder")}</p>
          {mots}
          <Avancer id={id} geste="payer">
            {t("verifier.arrive")}
          </Avancer>
          <PasRecu nom={nom}>{relance}</PasRecu>
        </>
      );
    case "attendre":
      return (
        <>
          <TitreEtat>{t("attendre.titre")}</TitreEtat>
          <p className={para}>{t.rich("attendre.texte", { nom, montant, moyen, quand: c.passee, b })}</p>
          <p className={cn(para, "mt-2.5 mb-4.5")}>{t("attendre.stock")}</p>
          {mots}
          <p className={cn(para, "mb-3")}>{t("attendre.deja")}</p>
          <Avancer id={id} geste="payer" look="bord">
            {t("verifier.arrive")}
          </Avancer>
        </>
      );
    case "fabriquer": {
      const { total, faits } = c.objets;
      const complet = faits === total;
      return (
        <>
          <TitreEtat>{t(complet ? "fabriquer.aValider" : "fabriquer.titre")}</TitreEtat>
          <p className={cn(para, "mb-4.5")}>{complet ? t("fabriquer.relire") : faits > 0 ? t("fabriquer.encore", { n: total - faits }) : t("fabriquer.debut")}</p>
          {mots}
          <Geste action={validerHarona.bind(null, id, true)} disabled={!complet}>
            {t("fabriquer.valider")}
          </Geste>
          {faits === 0 && <PasPayee commande={c} />}
        </>
      );
    }
    case "emballer":
      return (
        <>
          <TitreEtat>{t("emballer.titre")}</TitreEtat>
          <p className={cn(para, "mb-4.5")}>{t(c.prete ? "emballer.texte" : "emballer.rien")}</p>
          {mots}
          <Envoyer id={id} suivi={c.suivi} aide={aide} />
          {c.prete && c.objets.total > 0 ? (
            <Geste action={validerHarona.bind(null, id, false)} look="lien" className="mt-2">
              {t("emballer.annulerValidation")}
            </Geste>
          ) : (
            <PasPayee commande={c} />
          )}
        </>
      );
    case "route":
      return (
        <>
          <TitreEtat>{t("route.titre")}</TitreEtat>
          <p className={cn(para, "mb-4.5")}>{c.paye ? t("route.texte", { nom }) : t.rich("route.especes", { nom, montant, b })}</p>
          {mots}
          <Avancer id={id} geste="livrer" className="h-auto min-h-12 py-2 whitespace-normal">
            {c.paye ? t("route.livre") : t("route.livreRecu", { montant })}
          </Avancer>
          <NoterSuivi id={id} suivi={c.suivi} aide={aide} />
          <div className="mt-1 grid justify-items-start">
            <Avancer id={id} geste="pasPartie" look="lien">
              {t("route.pasPartie")}
            </Avancer>
            <Retour commande={c} />
          </div>
        </>
      );
    case "livree":
      return (
        <>
          <TitreEtat>{t("livree.titre")}</TitreEtat>
          <p className={para}>{c.compte ? t("livree.avis", { nom }) : t("livree.fini")}</p>
          {mots && <div className="mt-4.5">{mots}</div>}
          <div className="mt-2 grid justify-items-start">
            <Avancer id={id} geste="pasLivree" look="lien">
              {t("livree.pasLivree")}
            </Avancer>
            <Retour commande={c} />
          </div>
        </>
      );
    case "annulee":
      return (
        <>
          <TitreEtat>{t("annulee.titre")}</TitreEtat>
          {c.paye ? (
            <>
              <p className={para}>{t("annulee.avaitPaye", { nom })}</p>
              <p className="my-2 text-[2.125rem] leading-[1.1] font-extrabold tracking-[-0.035em] wrap-break-word">{t("annulee.aRembourser", { montant })}</p>
              <p className={cn(para, "mb-4")}>{t("annulee.envoyer")}</p>
              <Avancer id={id} geste="rembourser">
                {t("annulee.rembourse")}
              </Avancer>
            </>
          ) : (
            <p className={para}>{t("annulee.rienRecu")}</p>
          )}
          <p className={cn(para, "mt-3.5")}>{c.stock}</p>
          {mots && <div className="mt-4.5">{mots}</div>}
        </>
      );
    case "remboursee":
      return (
        <>
          <TitreEtat>{t("remboursee.titre")}</TitreEtat>
          <p className={para}>{t.rich("remboursee.texte", { montant, nom, b })}</p>
          <p className={cn(para, "mt-3.5")}>{c.stock}</p>
          {mots && <div className="mt-4.5">{mots}</div>}
          <Avancer id={id} geste="pasRemboursee" look="lien" className="mt-2">
            {t("remboursee.pasRemboursee")}
          </Avancer>
        </>
      );
  }
}

/** Un « C'est arrivé » de trop : possible tant que rien n'est coché. */
function PasPayee({ commande: { id, especes } }: { commande: EtatDeCommande }) {
  const t = useTranslations("admin.order");
  if (especes) return null;
  return (
    <Avancer id={id} geste="pasPayee" look="lien" className="mt-2">
      {t("pasPayee")}
    </Avancer>
  );
}

const Retour = ({ commande: { id, stock, aRendre } }: { commande: EtatDeCommande }) => <Annuler id={id} geste="retour" stock={stock} rembourser={aRendre} />;

const bulle = "mb-4 rounded-[0.375rem_1.875rem_0.375rem_0.375rem] bg-white px-5 py-4 text-[1.0625rem] leading-[1.35] wrap-break-word";

/** Ce que le client a demandé pour ce colis : il se lit avant d'emballer. */
export function Mots({ note, nom, voyelle, cadeau }: { note: string | null; nom: string; voyelle: string; cadeau: { recoit: string; anonyme: boolean; sansPrix: boolean; mot: string } | null }) {
  const t = useTranslations("admin.order");
  return (
    <>
      {cadeau && (
        <div className={bulle}>
          <p className="flex items-center gap-2 font-bold">
            <Gift className="size-5 shrink-0" strokeWidth={2.2} aria-hidden /> {t("gift")}
          </p>
          <p>{t("giftText", { recipient: cadeau.recoit })}</p>
          {cadeau.anonyme && <p className="mt-2 font-bold">{t("giftSecret")}</p>}
          {cadeau.sansPrix && <p className="mt-2 font-bold">{t("giftNoPrices")}</p>}
          {cadeau.mot && (
            <figure className="mt-3 border-t border-border pt-3">
              <figcaption>{t("giftMessage")}</figcaption>
              <blockquote className="mt-1 text-xl leading-snug font-bold whitespace-pre-line">{cadeau.mot}</blockquote>
            </figure>
          )}
        </div>
      )}
      {note && (
        <div className={bulle}>
          <p className="font-bold">{t("mot", { nom, voyelle })}</p>
          <p className="whitespace-pre-line">{note}</p>
        </div>
      )}
    </>
  );
}
