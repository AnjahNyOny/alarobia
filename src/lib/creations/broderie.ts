import type { CleCreation } from "./creations";
import type { CleObjet } from "./objets";

/** Broderie : barème du propriétaire (24/12/2026), 5 000 Ar par face, puis selon la surface de fil et le nombre de couleurs. */
export const BRODERIE_DES_CENTS = 500_000;

/** Montant calculé une fois pour chaque création brodée montrée sur le site, en unités mineures. */
const MONTANTS: Partial<Record<`${CleObjet} ${CleCreation}`, number>> = {
  "casquette royal": 500_000,
  "casquette harona": 600_000,
  "tshirt zebu": 800_000,
  "tote orchidee": 700_000,
  "body harona": 600_000,
  "coussin royal": 700_000,
};

export const prixBroderieCents = (objet: CleObjet, creation: CleCreation) => MONTANTS[`${objet} ${creation}`] ?? BRODERIE_DES_CENTS;
