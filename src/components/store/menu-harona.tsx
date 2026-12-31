import { Creation } from "@/components/creations/creation";
import { Harona } from "@/components/creations/harona";
import { HaronaFormes } from "@/components/creations/harona-formes";

const FORMES = "menu-harona";

/**
 * Le harona du bas du menu, décoratif. Il prend la hauteur que les liens et la recherche laissent libre, sans jamais
 * passer dessus, et disparaît sur un écran trop court.
 */
export function MenuHarona() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative hidden min-h-0 flex-1 overflow-hidden [container-type:size] [@media(min-height:740px)]:block">
      <HaronaFormes id={FORMES} />
      {/* 1,2 fois plus haut que large avec ses objets ; le bas du panier sort un peu de l'écran. */}
      <div className="absolute right-5 bottom-0 hidden w-[min(20rem,82cqw,80cqh)] translate-y-[3%] sm:right-6 [@container(min-height:9rem)]:block">
        <Harona formes={FORMES} coloris="rose" mot="Miora" encre="#ffffff">
          <div className="absolute z-2 -rotate-8" style={{ left: "4.5%", top: "-17.5%", width: "42%" }}>
            <Creation objet="coussin" creation="tresseb" nom="Miora" alt="" sizes="135px" />
          </div>
          <div className="absolute z-2 rotate-8" style={{ left: "51.6%", top: "-8.2%", width: "42%" }}>
            <Creation objet="casquette" creation="royal" couleur="#FFC933" imprime nom="Miora" alt="" sizes="135px" />
          </div>
        </Harona>
      </div>
    </div>
  );
}
