import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Creation } from "@/components/creations/creation";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { PrenomProvider } from "@/components/creations/prenom";
import { tailles } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import { getCart } from "@/lib/cart";
import { PRENOM_DEFAUT } from "@/lib/creations/prenom";
import { cn } from "@/lib/utils";
import { HaronaAuNom } from "./harona-au-nom";
import { lien } from "./styles";

/** Les deux adresses, /login et /register, comme les deux moitiés d'un même choix. */
async function Bascule({ page, next }: { page: "login" | "register"; next?: string }) {
  const t = await getTranslations("auth");
  const suite = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <nav aria-label={t("nav")} className="max-w-full self-start">
      <ul className="flex rounded-full border-2 border-foreground bg-white">
        {([["register", t("registerTitle")], ["login", t("haveAccount")]] as const).map(([cle, texte]) => (
          <li key={cle} className="group flex">
            <Link
              href={`/${cle}${suite}`}
              aria-current={cle === page ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center px-3.5 py-1 text-center font-[650] group-first:rounded-l-full group-last:rounded-r-full sm:px-4.5",
                cle === page ? "bg-primary text-primary-foreground" : "underline-offset-4 hover:underline",
              )}
            >
              {texte}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Cadre commun de la connexion, de l'inscription et du mot de passe oublié : le harona au nom du visiteur à gauche (dessus
 * sur téléphone), le contenu dans un panneau blanc. Sur ordinateur, le panneau va jusqu'au bord de l'écran, même au-delà
 * de 1440 px.
 */
function CadreCompte({ titre, children }: { titre: string; children: ReactNode }) {
  // Images muettes : le harona illustre le champ, il n'ajoute rien à lire.
  return (
    <PrenomProvider repli={PRENOM_DEFAUT} defaut="">
      <HaronaFormes />
      <section data-entete="rose" className="relative -mt-16 overflow-hidden bg-rose lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="lg:grid lg:min-h-[max(62.5cqw,46rem)] lg:grid-cols-[minmax(0,1fr)_max(43.05cqw,28rem)]">
            <div className="flex flex-col">
              <h1 className="display px-4 pt-20 text-[clamp(2.5rem,13.85cqw,5.5rem)] sm:px-6 lg:max-w-[47cqw] lg:px-9 lg:pt-29 lg:text-[6.39cqw]">{titre}</h1>
              <HaronaAuNom
                coussin={<Creation objet="coussin" creation="tresse" alt="" priority sizes={tailles(208, "29vw")} />}
                gourde={<Creation objet="gourde" creation="debout" alt="" priority sizes={tailles(83, "12vw")} />}
                casquette={<Creation objet="casquette" creation="royal" couleur="#FFC933" imprime alt="" priority sizes={tailles(172, "24vw")} />}
              />
            </div>
            <div className="relative z-9 flex flex-col gap-4.5 rounded-t-[34px] bg-white px-4 pt-7 pb-12 sm:px-6 lg:justify-center lg:gap-6 lg:rounded-t-none lg:rounded-l-[56px] lg:px-[4.45cqw] lg:pt-30 lg:pb-16">
              <div aria-hidden className="absolute inset-y-0 left-full hidden w-screen bg-white lg:block" />
              {children}
            </div>
          </div>
        </div>
      </section>
    </PrenomProvider>
  );
}

/** Connexion et inscription. */
export async function Connexion({ page, next, children }: { page: "login" | "register"; next?: string; children: ReactNode }) {
  const [t, cart] = await Promise.all([getTranslations("auth"), getCart()]);
  return (
    <CadreCompte titre={t("title")}>
      <Bascule page={page} next={next} />
      {children}
      <Link href={cart.lines.length > 0 ? "/checkout" : "/products"} className={cn(lien, "self-start")}>
        {t("guest")}
      </Link>
    </CadreCompte>
  );
}

/** Mot de passe oublié : le même cadre, sans la bascule, avec le retour à la connexion. */
export async function MotDePasse({ titre, children }: { titre: string; children: ReactNode }) {
  const t = await getTranslations("auth");
  return (
    <CadreCompte titre={titre}>
      {children}
      <Link href="/login" className={cn(lien, "self-start")}>
        {t("backToLogin")}
      </Link>
    </CadreCompte>
  );
}
