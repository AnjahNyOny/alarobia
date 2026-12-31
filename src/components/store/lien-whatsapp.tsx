import type { ReactNode } from "react";
import { whatsappLink } from "@/lib/notify-links";

/** Lien vers la conversation WhatsApp de la boutique (`StoreSettings.whatsappNumber`), message déjà écrit s'il y en a un. Rien sans numéro. */
export function LienWhatsapp({ numero, message, className, children }: { numero: string; message?: string; className?: string; children: ReactNode }) {
  const href = whatsappLink(numero, message);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
