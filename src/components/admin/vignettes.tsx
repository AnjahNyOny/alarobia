import Image from "next/image";
import { lireCreationCommandee } from "@/lib/etabli/commande";
import { cn } from "@/lib/utils";

type Article = { id: string; imageUrl: string | null; customization?: string | null };

/**
 * Les objets d'une commande, côte à côte : une création de L'établi est détourée et se pose telle quelle, une photo de
 * produit garde un cadre arrondi. Décoratif : le nom et le nombre d'objets sont écrits à côté.
 */
export function Vignettes({ items, max = 3, taille = 56, className }: { items: readonly Article[]; max?: number; taille?: number; className?: string }) {
  const montres = items.filter((i) => i.imageUrl).slice(0, max);
  const reste = items.length - montres.length;
  return (
    <span aria-hidden className={cn("flex items-center", className)}>
      {montres.map((item, i) => (
        <span key={item.id} className={cn("relative shrink-0", i > 0 && "-ml-1.5", !lireCreationCommandee(item.customization) && "overflow-hidden rounded-xl bg-muted")} style={{ width: taille, height: taille }}>
          <Image src={item.imageUrl!} alt="" fill sizes={`${taille}px`} className="object-contain" />
        </span>
      ))}
      {reste > 0 && montres.length > 0 && <span className="ml-2 text-[0.9375rem] font-semibold tabular-nums">+{reste}</span>}
    </span>
  );
}
