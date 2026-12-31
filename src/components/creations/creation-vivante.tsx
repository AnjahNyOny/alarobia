"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CleCreation } from "@/lib/creations/creations";
import type { CleToutObjet } from "@/lib/creations/objets";
import { cn } from "@/lib/utils";
import { usePrenom } from "./prenom";

/** Attente après la dernière frappe avant de peindre. */
const PAUSE_MS = 150;
/** On peint aussi ce qui va bientôt arriver à l'écran. */
const MARGE = "300px";

type Props = {
  objet: CleToutObjet;
  creation: CleCreation;
  couleur?: string;
  imprime?: boolean;
  nom?: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  taille: { width: number; height: number };
  /** Images fabriquées à l'avance, par prénom. */
  images: Record<string, string>;
  /** Image montrée dans le HTML du serveur. */
  depart: string;
};

/**
 * Création qui suit le prénom : image fabriquée si elle existe, sinon canevas peint par le moteur. L'un des deux
 * reste toujours visible ; on n'échange qu'une fois le nouveau prêt. En cas d'échec réseau, rien ne change à l'écran.
 */
export function CreationVivante({ objet, creation, couleur, imprime, nom: fixe, alt, sizes, priority, className, taille, images, depart }: Props) {
  const { nom: duVisiteur } = usePrenom();
  const nom = fixe ?? duVisiteur;
  const cadre = useRef<HTMLSpanElement>(null);
  const canevas = useRef<HTMLCanvasElement>(null);
  const [nomAuDepart] = useState(nom);
  const [proche, setProche] = useState(false);
  const [chargee, setChargee] = useState(depart);
  const [enEchec, setEnEchec] = useState<string | null>(null);
  const [peint, setPeint] = useState<string | null>(null);

  const trouvee = Object.hasOwn(images, nom) ? images[nom] : null;
  const voulue = trouvee === enEchec ? null : trouvee;
  const imagePrete = voulue !== null && voulue === chargee;
  // L'image est revenue : l'ancien dessin ne doit pas réapparaître à la prochaine lettre.
  if (imagePrete && peint !== null) setPeint(null);
  const montreCanevas = peint !== null && !imagePrete;

  useEffect(() => {
    const element = cadre.current;
    if (!element) return;
    const observateur = new IntersectionObserver(([entree]) => setProche(entree.isIntersecting), { rootMargin: MARGE });
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);

  useEffect(() => {
    const toile = canevas.current;
    if (voulue !== null || !proche || peint === nom || !toile) return;
    let annule = false;
    const minuterie = setTimeout(
      async () => {
        try {
          const [{ peindre }, { CREATIONS }] = await Promise.all([import("@/lib/creations/moteur"), import("@/lib/creations/creations")]);
          if (annule) return;
          const sortie = { largeur: cadre.current?.clientWidth || taille.width / 2, densite: Math.min(2, window.devicePixelRatio || 1) };
          const pose = await peindre(toile, { objet, creation: imprime ? { ...CREATIONS[creation], broderie: false } : creation, nom, couleur }, sortie);
          // Même si le prénom a changé entre-temps : c'est bien celui-ci que porte le canevas.
          if (pose) setPeint(nom);
        } catch {
          // Moteur, police ou photo injoignable : l'image ou le dessin précédent reste en place.
        }
      },
      // Une création qui vient d'apparaître se peint tout de suite : le visiteur n'est pas en train d'écrire.
      nom === nomAuDepart ? 0 : PAUSE_MS,
    );
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [voulue, proche, peint, nom, nomAuDepart, objet, creation, couleur, imprime, taille.width]);

  const source = voulue ?? chargee;
  return (
    <span ref={cadre} className={cn("relative block w-full", className)} style={{ aspectRatio: `${taille.width} / ${taille.height}` }}>
      <Image
        src={source}
        alt={alt}
        {...taille}
        sizes={sizes}
        preload={priority}
        className={cn("block h-full w-full", montreCanevas && "invisible")}
        onLoad={() => setChargee(source)}
        onError={() => setEnEchec(source)}
      />
      <canvas ref={canevas} {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} className={cn("absolute inset-0 h-full w-full", !montreCanevas && "invisible")} />
    </span>
  );
}
