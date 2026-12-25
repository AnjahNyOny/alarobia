"use client";

import type { ReactNode } from "react";
import { usePrenom } from "@/components/creations/prenom";
import { Link } from "@/i18n/navigation";
import { lienFiche } from "@/lib/creations/lien";

/** Lien vers une fiche, avec le prénom écrit dans le héros. Pas de préchargement : l'adresse change à chaque lettre. */
export function LienPrenom({ slug, textMax, className, children }: { slug: string; textMax: number; className?: string; children: ReactNode }) {
  const { saisie } = usePrenom();
  return (
    <Link href={lienFiche(slug, textMax, saisie)} prefetch={false} className={className}>
      {children}
    </Link>
  );
}
