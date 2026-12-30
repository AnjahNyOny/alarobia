"use client";

import { useTranslations } from "next-intl";
import { hauteurPour, type CleToutObjet } from "@/lib/creations/objets";
import { couleurDe, teinte, vueAdaptee } from "@/lib/etabli/atelier";
import { rapportDe, type ProduitEtabli } from "@/lib/etabli/produit";
import { cn } from "@/lib/utils";
import { Vignette } from "./commandes";
import { TITRE } from "./titre";
import { useEtabli } from "./contexte";

/** Objets montrés, dans l'ordre, et leur largeur à l'écran : les proportions entre eux sont celles de la réalité. */
const RANGEE: readonly (readonly [CleToutObjet, number])[] = [["tshirt", 210], ["tasse", 210], ["tote", 150], ["coussin", 230], ["casquette", 210], ["gourde", 80], ["body", 180], ["polo", 200], ["sweat", 210], ["tablier", 150], ["coque", 90], ["carnet", 150], ["tapis", 210], ["sacCordons", 200], ["sacDos", 150], ["short", 200], ["bougie", 130], ["plaque", 140], ["portefeuille", 170], ["portecles", 170], ["magique", 210], ["cleUsb", 170], ["tshirtAmple", 230], ["colRond", 215], ["bob", 210], ["bonnet", 170], ["gobelet", 95], ["trousse", 170], ["tshirtEnfant", 170], ["affiche", 150], ["plaid", 190], ["sousVerre", 100], ["badge", 80], ["tapisBureau", 250], ["poloLong", 215]];
const NOMBRE = 6;

/** La création en cours sur d'autres objets en vente. En toucher un y passe. */
export function MemeDessin() {
  const t = useTranslations("etabli.meme");
  const { etat, ctx, agir, produit } = useEtabli();
  const autres = RANGEE.flatMap(([objet, largeur]): { p: ProduitEtabli; largeur: number }[] => {
    const p = objet === produit.objet ? undefined : ctx.produits.find((x) => x.objet === objet && x.stock > 0);
    return p ? [{ p, largeur }] : [];
  }).slice(0, NOMBRE);
  if (autres.length === 0) return null;
  const passer = (p: ProduitEtabli) => {
    agir({ type: "mode", mode: "modifier" });
    agir({ type: "objet", produitId: p.id });
    document.getElementById("etabli")?.scrollIntoView();
    document.getElementById("etabli-panneau")?.focus({ preventScroll: true });
  };
  return (
    <section aria-labelledby="meme-titre" className="bg-white py-14 lg:py-21">
      <div className="mx-auto w-full max-w-360 px-4 sm:px-6 lg:px-10">
        <h2 id="meme-titre" className={cn(TITRE, "text-[clamp(2.75rem,6.1vw,5.5rem)] leading-[0.88]")}>
          {t("titre")}
        </h2>
        <p className="mt-4 text-lg lg:text-[1.1875rem]">{t("lead")}</p>
        <ul className="-mx-4 mt-8 flex items-end gap-7 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-11 lg:justify-between lg:gap-4 lg:overflow-visible lg:px-0">
          {autres.map(({ p, largeur }) => {
            const creation = vueAdaptee(etat, ctx, p);
            const couleur = teinte(couleurDe(etat, ctx, p));
            return (
              <li key={p.id} className="shrink-0 lg:shrink">
                <button type="button" aria-label={t("passer", { nom: p.nom })} onClick={() => passer(p)} className="group flex cursor-pointer flex-col items-center gap-2.5 font-[650]">
                  <Vignette
                    cle={JSON.stringify([creation, couleur])}
                    peindre={(m, toile, densite) => m.peindre(toile, { objet: p.objet, rapport: rapportDe(p, ""), creation, couleur }, { largeur, densite })}
                    className="h-auto w-[calc(var(--l)*0.78)] max-w-full lg:w-(--l)"
                    style={{ "--l": `${largeur}px`, aspectRatio: `${largeur}/${hauteurPour(p.objet, largeur)}` } as React.CSSProperties}
                  />
                  <span className="underline-offset-4 group-hover:underline">{p.nom}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
