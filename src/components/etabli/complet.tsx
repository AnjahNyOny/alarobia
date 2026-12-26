"use client";

import type { ComponentProps } from "react";
import { EtabliProvider } from "./contexte";
import { Etabli } from "./etabli";
import { MemeDessin } from "./meme-dessin";

/** L'établi et la bande « Le même dessin sur… », qui partagent le même dessin. Chargés par `a-part.tsx`. */
export function EtabliComplet(props: Omit<ComponentProps<typeof EtabliProvider>, "children">) {
  return (
    <EtabliProvider {...props}>
      <Etabli />
      <MemeDessin />
    </EtabliProvider>
  );
}
