"use client";

import { useEffect } from "react";

/** Ouvre la question visée par l'adresse (`/help#retours`), à l'arrivée sur la page comme au clic sur un lien d'ancre. */
export function OuvreAncre() {
  useEffect(() => {
    const ouvrir = () => {
      const cible = document.getElementById(window.location.hash.slice(1));
      if (!(cible instanceof HTMLDetailsElement)) return;
      cible.open = true;
      cible.scrollIntoView();
    };
    ouvrir();
    window.addEventListener("hashchange", ouvrir);
    return () => window.removeEventListener("hashchange", ouvrir);
  }, []);
  return null;
}
