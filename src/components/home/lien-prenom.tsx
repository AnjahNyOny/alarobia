"use client";

import type { ReactNode } from "react";
import { usePrenom } from "@/components/creations/prenom";
import { Link } from "@/i18n/navigation";
import type { CleCreation } from "@/lib/creations/creations";
import { lienFiche } from "@/lib/creations/lien";

/** Lien vers une fiche, avec le prénom écrit dans le héros et la création montrée. Pas de préchargement : l'adresse change à chaque lettre. */
export function LienPrenom({ slug, textMax, idee, className, children }: { slug: string; textMax: number; idee?: CleCreation; className?: string; children: ReactNode }) {
  const { saisie } = usePrenom();
  return (
    <Link href={lienFiche(slug, textMax, saisie, idee)} prefetch={false} className={className}>
      {children}
    </Link>
  );
}
