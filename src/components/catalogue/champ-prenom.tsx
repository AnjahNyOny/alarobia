"use client";

import { usePrenom } from "@/components/creations/prenom";
import { PRENOM_MAX } from "@/lib/creations/prenom";

/** Le prénom que portent les créations de la page. */
export function ChampPrenom({ label, placeholder }: { label: string; placeholder: string }) {
  const { saisie, ecrire } = usePrenom();
  return (
    <label className="block text-base font-bold">
      {label}
      <input
        type="text"
        value={saisie}
        maxLength={PRENOM_MAX}
        autoComplete="off"
        enterKeyHint="done"
        placeholder={placeholder}
        onChange={(e) => ecrire(e.target.value)}
        className="mt-2 block h-14 w-full rounded-full border-2 border-foreground bg-white px-6 text-xl font-[650] placeholder:text-muted-foreground"
      />
    </label>
  );
}
