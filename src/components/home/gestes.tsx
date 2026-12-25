import { cn } from "@/lib/utils";
import { Section, TITRE } from "./section";

const SOUS_TITRE = "lg:text-[6.1cqw]";

type Zone = { id: string; nom: string; delai: string; prix: string };

/** Comment se passe une commande, puis où et quand elle arrive. */
export function Gestes({
  titre,
  etapes,
  ile,
}: {
  titre: string;
  etapes: { titre: string; textes: string[] }[];
  ile: { titre: string; fabrication: string; zones: Zone[]; notes: string[] };
}) {
  return (
    <div className="bg-white">
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-10 lg:pt-24 lg:pb-25">
          <section aria-labelledby="etapes-titre">
            <h2 id="etapes-titre" className={cn(TITRE, SOUS_TITRE)}>
              {titre}
            </h2>
            {/* Numérotation justifiée : c'est une vraie séquence. */}
            <ol className="mt-5 lg:mt-6">
              {etapes.map((e, i) => (
                <li key={e.titre} className="grid grid-cols-[4rem_minmax(0,1fr)] items-baseline py-3 lg:grid-cols-[7.5rem_minmax(0,1fr)] lg:py-5.5">
                  <span className="text-6xl leading-[0.8] font-extrabold tracking-[-0.05em] text-orange lg:text-[5.75rem] lg:leading-[0.8]" aria-hidden>
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="mb-0.5 text-[1.375rem] font-bold tracking-[-0.02em] lg:mb-1 lg:text-[1.75rem]">{e.titre}</h3>
                    {e.textes.map((texte) => (
                      <p key={texte} className="max-w-100 lg:text-lg">
                        {texte}
                      </p>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          {ile.zones.length > 0 && (
            <section aria-labelledby="ile-titre">
              <h2 id="ile-titre" className={cn(TITRE, SOUS_TITRE)}>
                {ile.titre}
              </h2>
              <p className="mt-6 mb-2.5 max-w-130 lg:mt-10 lg:text-[1.1875rem]">{ile.fabrication}</p>
              <dl>
                {ile.zones.map((z) => (
                  <div key={z.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1 py-3">
                    <dt className="text-[1.375rem] font-bold tracking-[-0.02em] lg:text-[1.5625rem]">{z.nom}</dt>
                    <dd className="text-[1.375rem] font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums lg:text-[1.5625rem]">{z.prix}</dd>
                    <dd className="col-span-full lg:text-[1.1875rem]">{z.delai}</dd>
                  </div>
                ))}
              </dl>
              {ile.notes.map((note) => (
                <p key={note} className="mt-3 max-w-130 lg:text-lg">
                  {note}
                </p>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
