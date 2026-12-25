import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo : un harona (le panier tressé des marchés) marqué « ar », abréviation de l'ariary et début d'Alarobia.
 * Fichiers fixes de public/logo : le navigateur les garde en cache d'une page à l'autre. `className` règle la hauteur ;
 * la largeur suit. `name` est le texte lu, vide quand un lien ou un texte voisin nomme déjà la boutique.
 */
type Variant = "noir" | "noir-fond-sombre" | "couleur" | "couleur-fond-sombre";
type Props = { name?: string; className?: string; loading?: "eager" | "lazy" };

export function Logo({ variant = "noir", name = "Alarobia", className, loading }: Props & { variant?: Variant }) {
  return <Image src={`/logo/alarobia-${variant}.svg`} alt={name} width={727} height={208} unoptimized loading={loading} className={cn("h-9 w-auto max-w-none", className)} />;
}

/** Le harona seul. « petit » est redessiné pour les tailles sous 40 px environ : moins de mailles, plus lisible. */
export function LogoMark({ variant = "petit", name = "", className, loading }: Props & { variant?: "petit" | "noir" | "couleur" | "couleur-fond-sombre" }) {
  return <Image src={`/logo/symbole-${variant}.svg`} alt={name} width={202} height={208} unoptimized loading={loading} className={cn("h-7 w-auto max-w-none", className)} />;
}
