import Image from "next/image";
import { Creation } from "@/components/creations/creation";
import { tailles } from "@/components/home/section";
import { hauteurPour, type CleObjet } from "@/lib/creations/objets";
import type { eventailDe, Exemple } from "./exemples";

type Gourdes = ReturnType<typeof eventailDe>;

function Eventail({ gourdes, alt }: { gourdes: Gourdes; alt: string }) {
  return (
    // Le cadre laisse sur les côtés la place des gourdes penchées : aucune ne sort de l'écran.
    <div role="img" aria-label={alt} className="mx-auto flex w-[80cqw] max-w-110 px-[1cqw] pb-[6%] lg:mr-[2.2cqw] lg:w-[46.5cqw] lg:max-w-none lg:px-0">
      {gourdes.map((g) => (
        <div key={g.nom} className="-mx-[0.5%] min-w-0 flex-1" style={{ transform: `rotate(${g.rotation}deg) translateY(${g.y}%)` }}>
          <Creation objet="gourde" creation={g.creation} couleur={g.couleur} imprime={g.imprime} nom={g.nom} alt="" priority sizes={tailles(138, "(min-width: 550px) 90px, 17vw")} />
        </div>
      ))}
    </div>
  );
}

export type Photo = { url: string; alt: string };

/** Le produit en grand : l'éventail pour la gourde, sa création pour un autre objet dessiné, sinon sa photo. */
export function GrandObjet({ exemple, gourdes, photo, alt }: { exemple: Exemple | null; gourdes: Gourdes; photo: Photo | null; alt: string }) {
  if (exemple?.objet === "gourde") return <Eventail gourdes={gourdes} alt={alt} />;
  if (exemple) {
    const { objet, creation, couleur, imprime, nom } = exemple;
    // Aussi grand que possible dans 600 × 620 px sur ordinateur, 320 × 330 sur téléphone.
    const ratio = hauteurPour(objet, 1000) / 1000;
    const [ordinateur, telephone] = [Math.min(600, 620 / ratio), Math.min(320, 330 / ratio)].map(Math.round);
    return (
      <div className="mx-auto w-(--tel) lg:w-(--pc)" style={{ "--tel": `min(${(telephone / 3.9).toFixed(1)}cqw, ${Math.round(telephone * 1.3)}px)`, "--pc": `${(ordinateur / 14.4).toFixed(2)}cqw` } as React.CSSProperties}>
        <Creation {...{ objet, creation, couleur, imprime, nom }} alt={alt} priority sizes={tailles(ordinateur, `(min-width: 507px) ${Math.round(telephone * 1.3)}px, ${(telephone / 3.9).toFixed(1)}vw`)} />
      </div>
    );
  }
  if (!photo) return null;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-full bg-white lg:w-[43cqw] lg:max-w-none">
      <Image src={photo.url} alt={photo.alt} fill priority sizes={tailles(620, "(min-width: 480px) 448px, 92vw")} className="object-cover" />
    </div>
  );
}

/** Largeur des objets dans « Les mercredis d'avant », en pixels ; les trois quarts sur téléphone. */
const LARGEURS: Record<CleObjet, number> = { tote: 180, tasse: 230, coussin: 260, gourde: 84, tshirt: 270, casquette: 240, body: 230, coque: 124, portecles: 230, magique: 230 };
const LARGEUR_PHOTO = 230;

export const largeurObjet = (exemple: Exemple | null) => (exemple ? LARGEURS[exemple.objet] : LARGEUR_PHOTO);

/** Le même produit en petit. Image muette : son nom est écrit dessous. */
export function PetitObjet({ exemple, photo }: { exemple: Exemple | null; photo: Photo | null }) {
  const largeur = largeurObjet(exemple);
  const sizes = `(min-width: 1024px) ${largeur}px, ${Math.round(largeur * 0.75)}px`;
  if (exemple) {
    const { objet, creation, couleur, imprime, nom } = exemple;
    return <Creation {...{ objet, creation, couleur, imprime, nom }} alt="" sizes={sizes} />;
  }
  return <div className="relative aspect-square overflow-hidden rounded-full bg-muted">{photo && <Image src={photo.url} alt="" fill sizes={sizes} className="object-cover" />}</div>;
}
