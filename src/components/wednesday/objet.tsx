import Image from "next/image";
import { Creation } from "@/components/creations/creation";
import { tailles } from "@/components/home/section";
import { hauteurPour, type CleObjet } from "@/lib/creations/objets";
import { EXEMPLES } from "./exemples";

/** L'éventail de gourdes : inclinaison en degrés, descente en % de la hauteur. */
const EVENTAIL = [
  { nom: "Soa", creation: "debout", rotation: -8, y: 6 },
  { nom: "Miora", creation: "debout2", couleur: "#FFD0E4", rotation: -3, y: 1.2 },
  { nom: "Hery", creation: "debout", couleur: "#0E8F5B", rotation: 2, y: 0 },
  { nom: "Tahina", creation: "debout", couleur: "#2F5BEA", rotation: 6, y: 2 },
  { nom: "Zoky", creation: "debout", couleur: "#FFC933", rotation: 10, y: 8 },
] as const;

function Eventail({ alt }: { alt: string }) {
  return (
    // Le cadre laisse sur les côtés la place des gourdes penchées : aucune ne sort de l'écran.
    <div role="img" aria-label={alt} className="mx-auto flex w-[80cqw] max-w-110 px-[1cqw] pb-[6%] lg:mr-[2.2cqw] lg:w-[46.5cqw] lg:max-w-none lg:px-0">
      {EVENTAIL.map((g) => (
        <div key={g.nom} className="-mx-[0.5%] min-w-0 flex-1" style={{ transform: `rotate(${g.rotation}deg) translateY(${g.y}%)` }}>
          <Creation objet="gourde" creation={g.creation} couleur={"couleur" in g ? g.couleur : undefined} nom={g.nom} alt="" priority sizes={tailles(138, "(min-width: 550px) 90px, 17vw")} />
        </div>
      ))}
    </div>
  );
}

export type Photo = { url: string; alt: string };

/** Le produit en grand : l'éventail pour la gourde, sa création pour un autre objet dessiné, sinon sa photo. */
export function GrandObjet({ objet, photo, alt }: { objet: CleObjet | null; photo: Photo | null; alt: string }) {
  if (objet === "gourde") return <Eventail alt={alt} />;
  if (objet) {
    // Aussi grand que possible dans 600 × 620 px sur ordinateur, 320 × 330 sur téléphone.
    const ratio = hauteurPour(objet, 1000) / 1000;
    const [ordinateur, telephone] = [Math.min(600, 620 / ratio), Math.min(320, 330 / ratio)].map(Math.round);
    return (
      <div className="mx-auto w-(--tel) lg:w-(--pc)" style={{ "--tel": `min(${(telephone / 3.9).toFixed(1)}cqw, ${Math.round(telephone * 1.3)}px)`, "--pc": `${(ordinateur / 14.4).toFixed(2)}cqw` } as React.CSSProperties}>
        <Creation objet={objet} {...EXEMPLES[objet]} alt={alt} priority sizes={tailles(ordinateur, `(min-width: 507px) ${Math.round(telephone * 1.3)}px, ${(telephone / 3.9).toFixed(1)}vw`)} />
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

export const largeurObjet = (objet: CleObjet | null) => (objet ? LARGEURS[objet] : LARGEUR_PHOTO);

/** Le même produit en petit. Image muette : son nom est écrit dessous. */
export function PetitObjet({ objet, photo }: { objet: CleObjet | null; photo: Photo | null }) {
  const largeur = largeurObjet(objet);
  const sizes = `(min-width: 1024px) ${largeur}px, ${Math.round(largeur * 0.75)}px`;
  if (objet) return <Creation objet={objet} {...EXEMPLES[objet]} alt="" sizes={sizes} />;
  return <div className="relative aspect-square overflow-hidden rounded-full bg-muted">{photo && <Image src={photo.url} alt="" fill sizes={sizes} className="object-cover" />}</div>;
}
