"use client";

import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { PRENOM_DEFAUT, PRENOM_MAX } from "@/lib/creations/prenom";

type Prenom = {
  /** Ce qui est dans le champ, tel quel. */
  saisie: string;
  /** Ce qui s'écrit sur les objets : la saisie sans espaces autour, ou le texte de repli si le champ est vide. */
  nom: string;
  ecrire: (saisie: string) => void;
};

const Contexte = createContext<Prenom>({ saisie: PRENOM_DEFAUT, nom: PRENOM_DEFAUT, ecrire: () => {} });

/** Partage le prénom écrit par le visiteur entre le champ, les haronas et les créations. `repli` : « Votre nom ». */
export function PrenomProvider({ repli, defaut = PRENOM_DEFAUT, children }: { repli: string; defaut?: string; children: ReactNode }) {
  const [saisie, setSaisie] = useState(defaut);
  const valeur = useMemo(() => ({ saisie, nom: saisie.trim() || repli, ecrire: (texte: string) => setSaisie(texte.slice(0, PRENOM_MAX)) }), [saisie, repli]);
  return <Contexte value={valeur}>{children}</Contexte>;
}

export const usePrenom = () => use(Contexte);
