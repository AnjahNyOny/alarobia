import type { CSSProperties } from "react";
import { Creation } from "@/components/creations/creation";
import { cn } from "@/lib/utils";
import { cqw, grandBouton, Section, tailles, TITRE } from "./section";

/** Une équipe : même maillot, un nom et une couleur chacun. `tel` : place sur téléphone, en % ; les deux derniers n'y sont pas. */
const EQUIPE = [
  { nom: "Hery", couleur: "#0E8F5B", y: 40, rotation: -5, tel: { x: -3, y: 0, rotation: -6 } },
  { nom: "Miora", couleur: "#FF5A36", y: 0, rotation: 3, tel: { x: 42, y: 7, rotation: 5 } },
  { nom: "Tahina", couleur: "#2F5BEA", y: 56, rotation: -2, tel: { x: 17, y: 44, rotation: -2 } },
  { nom: "Soa", couleur: "#7A5CF0", y: 10, rotation: 4, tel: null },
  { nom: "Rivo", couleur: "#1B1B1B", y: 46, rotation: -4, tel: null },
];

export function Groupe({ titre, texte, bouton, href, alts }: { titre: string; texte: string; bouton: string; href: string; alts: Record<string, string> }) {
  return (
    <Section fond="bg-lilas" aria-labelledby="groupe-titre" className="flex flex-col pb-11 lg:block lg:pb-0">
      <h2 id="groupe-titre" className={cn(TITRE, "lg:mb-[5.5cqw] lg:min-h-42 lg:max-w-[60cqw]")}>
        {titre}
      </h2>
      <p className="mt-4 max-w-md text-[1.0625rem] lg:absolute lg:top-23 lg:right-10 lg:mt-0 lg:w-82.5 lg:text-[1.1875rem]">{texte}</p>
      {/* Dans le flux : un titre de trois lignes (malgache) pousse les maillots. */}
      <div className="relative mx-auto my-5 aspect-[350/430] w-full max-w-120 lg:left-[2.8cqw] lg:m-0 lg:-ml-10 lg:aspect-auto lg:h-[29.8cqw] lg:max-w-none">
        {EQUIPE.map((m, i) => (
          <div
            key={m.nom}
            className={cn("absolute top-(--ty) left-(--tx) w-[65.7%] rotate-(--tr) lg:top-(--y) lg:left-(--x) lg:w-[25cqw] lg:rotate-(--r)", !m.tel && "hidden lg:block")}
            style={{ "--x": cqw(-20 + i * 278), "--y": cqw(m.y), "--r": `${m.rotation}deg`, "--tx": `${m.tel?.x}%`, "--ty": `${m.tel?.y}%`, "--tr": `${m.tel?.rotation}deg` } as CSSProperties}
          >
            <Creation objet="tshirt" creation="equipe" couleur={m.couleur} nom={m.nom} alt={alts[m.nom]} sizes={tailles(360, "(min-width: 540px) 315px, 62vw")} />
          </div>
        ))}
      </div>
      {/* Sous le texte sur ordinateur, sous les maillots sur téléphone. */}
      <div className="lg:absolute lg:top-23 lg:right-10 lg:w-82.5">
        <p aria-hidden className="invisible hidden text-[1.1875rem] lg:mb-5 lg:block">
          {texte}
        </p>
        <a href={href} className={grandBouton()}>
          {bouton}
        </a>
      </div>
    </Section>
  );
}

export const EQUIPIERS = EQUIPE.map((m) => m.nom);
