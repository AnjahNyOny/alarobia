"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { Groupe } from "@/lib/catalogue";
import { cn } from "@/lib/utils";
import { pilule } from "./pilule";

type Props = {
  titre: string;
  /** Vide : moins de deux groupes en vente, rien à trier. */
  puces: { cle: Groupe; nom: string }[];
  tout: string;
  cartes: { cle: string; groupe: Groupe; contenu: ReactNode }[];
};

/** Les objets personnalisables et leurs puces de filtre. Les cartes, écrites par le serveur, restent dans la page : on les cache. */
export function Grille({ titre, puces, tout, cartes }: Props) {
  const t = useTranslations("catalog");
  const [groupe, setGroupe] = useState<Groupe | null>(null);
  const visibles = cartes.filter((c) => !groupe || c.groupe === groupe);
  const seule = visibles.length % 2 === 1 && cartes.length > 1 ? visibles.at(-1)?.cle : null;

  // Trois objets ou moins : des colonnes plus larges, centrées, au lieu d'une rangée de quatre à moitié vide.
  const peu = cartes.length < 4;
  const colonnes = (n: number, max = "27.5rem") => `repeat(${Math.min(n, cartes.length)}, minmax(0, ${peu ? max : "1fr"}))`;

  return (
    <>
      {puces.length > 0 && (
        <div role="group" aria-label={titre} className="relative flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6 lg:flex-wrap lg:px-10">
          {[{ cle: null, nom: tout }, ...puces].map((p) => (
            <button key={p.cle ?? "tout"} type="button" aria-pressed={groupe === p.cle} onClick={() => setGroupe(p.cle)} className={pilule(groupe === p.cle)}>
              {p.nom}
            </button>
          ))}
        </div>
      )}
      <p role="status" className="sr-only">
        {t("count", { count: visibles.length })}
      </p>
      {/* Deux rangées par carte (`subgrid`) : les objets posés sur la même ligne, les noms alignés dessous. */}
      <ul
        className="grid grid-cols-(--tel) justify-center gap-x-3.5 px-4 pt-7 sm:px-6 md:grid-cols-(--tablette) lg:grid-cols-(--pc) lg:gap-x-[0.9cqw] lg:px-10 lg:pt-12"
        style={{ "--tel": colonnes(2, cartes.length === 1 ? "17rem" : "1fr"), "--tablette": colonnes(3), "--pc": colonnes(4) } as CSSProperties}
      >
        {cartes.map((c) => (
          <li
            key={c.cle}
            className={cn(
              "relative row-span-2 grid-rows-subgrid gap-y-0 pb-9.5 lg:pb-16",
              visibles.includes(c) ? "grid" : "hidden",
              // Sur téléphone, le dernier d'un nombre impair se place au milieu.
              c.cle === seule && "max-md:col-span-2 max-md:w-[calc(50%-0.4375rem)] max-md:justify-self-center",
            )}
          >
            {c.contenu}
          </li>
        ))}
      </ul>
    </>
  );
}
