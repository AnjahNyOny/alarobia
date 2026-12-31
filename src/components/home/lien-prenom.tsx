"use client";

import type { ReactNode } from "react";
import { usePrenom } from "@/components/creations/prenom";
import { Link } from "@/i18n/navigation";
import type { CleCreation } from "@/lib/creations/creations";
import { lienFiche } from "@/lib/creations/lien";

/** Lien vers une fiche, avec le prénom écrit dans le héros, la création et la couleur d'objet montrées (`couleur` en hexadécimal). Pas de préchargement : l'adresse change à chaque lettre. */
export function LienPrenom({ slug, textMax, idee, couleur, className, children }: { slug: string; textMax: number; idee?: CleCreation; couleur?: string; className?: string; children: ReactNode }) {
  const { saisie } = usePrenom();
  return (
    <Link href={lienFiche(slug, textMax, saisie, idee, couleur)} prefetch={false} className={className}>
      {children}
    </Link>
  );
}
