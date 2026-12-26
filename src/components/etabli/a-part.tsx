"use client";

import dynamic from "next/dynamic";

/**
 * L'établi dans ses propres fichiers : la fiche d'un produit simple partage la page, et téléchargerait sinon tout l'outil
 * (l'import depuis un composant serveur ne le sépare pas). Le serveur l'écrit dans le HTML comme avant.
 */
export const EtabliAPart = dynamic(() => import("./complet").then((m) => m.EtabliComplet));
