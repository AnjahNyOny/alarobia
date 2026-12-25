"use client";

import { useState, useSyncExternalStore } from "react";

const abonner = () => () => {};
const lire = (cle: string) => {
  try {
    return sessionStorage.getItem(cle) === "1";
  } catch {
    return false; // stockage indisponible (navigation privée)
  }
};

/** Case à cocher gardée dans l'onglet, comme la saisie du formulaire (`draftKey`) : elle survit à un changement de langue. */
export function useCaseGardee(cle: string) {
  const gardee = useSyncExternalStore(abonner, () => lire(cle), () => false);
  const [choisie, setChoisie] = useState<boolean | null>(null);
  const cocher = (cochee: boolean) => {
    setChoisie(cochee);
    try {
      sessionStorage.setItem(cle, cochee ? "1" : "0");
    } catch {}
  };
  return [choisie ?? gardee, cocher] as const;
}
