import { Creation } from "@/components/creations/creation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { grandBouton, Section, tailles, TITRE } from "./section";

export function Broderie({ titre, texte, bouton, alt, href }: { titre: string; texte: string; bouton: string; alt: string; href: string }) {
  return (
    <Section fond="bg-vert text-white" aria-labelledby="broderie-titre" className="pb-0 lg:min-h-[52.8cqw] lg:pt-[8.3cqw] lg:pb-16">
      <div className="lg:ml-[56.25cqw] lg:w-[38cqw]">
        <h2 id="broderie-titre" className={cn(TITRE, "text-[clamp(2.75rem,16.4cqw,6.5rem)] lg:max-w-[5.5ch]")}>
          {titre}
        </h2>
        <p className="mt-4.5 mb-5.5 max-w-md text-[1.0625rem] lg:mt-7.5 lg:mb-7 lg:max-w-105 lg:text-xl">{texte}</p>
        <Link href={href} prefetch={false} className={grandBouton("jaune", "lg:min-w-57.5")}>
          {bouton}
        </Link>
      </div>
      {/* L'écusson déborde du cadre : il est plus grand que l'écran sur téléphone, coupé en haut et en bas sur ordinateur. */}
      <div className="mt-5 h-[92cqw] max-h-140 lg:mt-0 lg:h-0 lg:max-h-none">
        <Creation
          objet={null}
          creation="ecusson"
          alt={alt}
          // 82vw et non 119 : l'image de 640 px suffit aux téléphones, son fil reste net. 74 ko, contre 110 en 828 px et 157 en 1080.
          sizes={tailles(880, "(min-width: 640px) 720px, 82vw")}
          className="relative left-1/2 w-[118.5cqw] max-w-[45rem] -translate-x-1/2 -rotate-9 lg:absolute lg:top-[-4.2cqw] lg:left-[-4.9cqw] lg:w-[61.1cqw] lg:max-w-none lg:translate-x-0"
        />
      </div>
    </Section>
  );
}
