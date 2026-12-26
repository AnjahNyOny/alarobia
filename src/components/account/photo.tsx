"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Photo carrée d'un article commandé. Sans fichier (jamais enregistré, ou effacé depuis), un carré uni plutôt qu'une image cassée. */
export function Photo({ src, sizes, className }: { src: string | null; sizes: string; className?: string }) {
  const [absente, setAbsente] = useState(false);
  return (
    <span className={cn("relative block aspect-square overflow-hidden bg-stone", className)}>
      {src && !absente && <Image src={src} alt="" fill sizes={sizes} className="object-cover" onError={() => setAbsente(true)} />}
    </span>
  );
}
