import { useTranslations } from "next-intl";
import type { EtatVendeur } from "@/lib/a-fabriquer";
import { Pastille, type Ton } from "./kit";

const TON: Record<EtatVendeur, Ton> = {
  verifier: "orange",
  attendre: "bord",
  fabriquer: "jaune",
  emballer: "lilas",
  route: "bleu",
  livree: "vert",
  annulee: "gris",
  remboursee: "gris",
};

/** Où en est une commande, pour le vendeur (`etatVendeur` de src/lib/a-fabriquer.ts). */
export function EtatCommande({ etat, className }: { etat: EtatVendeur; className?: string }) {
  const t = useTranslations("admin.etats");
  return (
    <Pastille ton={TON[etat]} className={className}>
      {t(etat)}
    </Pastille>
  );
}
