import Image from "next/image";
import { cn } from "@/lib/utils";

/** L'objet d'une ligne : seul quand son aperçu est détouré (création de L'établi, format 2), sinon une photo aux coins arrondis. */
export function Visuel({ image, format, sizes, className }: { image: string | null; format?: number | null; sizes: string; className?: string }) {
  const detoure = format === 2;
  return (
    <span aria-hidden className={cn("relative block aspect-square", !detoure && "overflow-hidden rounded-[16%] bg-stone", className)}>
      {image && <Image src={image} alt="" fill sizes={sizes} loading="eager" className={detoure ? "object-contain" : "object-cover"} />}
    </span>
  );
}
