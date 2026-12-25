import { randomInt } from "node:crypto";

/*
 * Numéro de commande : « AL- » et six chiffres tirés au hasard. Assez court pour être dicté au téléphone ou recopié dans
 * un transfert Mobile Money ; tiré au hasard, il ne dit pas combien de commandes la boutique a reçues.
 */

const ESSAIS = 20;

/** Un numéro libre. `pris` dit si une commande le porte déjà. */
export async function nouveauNumero(pris: (numero: string) => Promise<boolean>, tirer = () => randomInt(100_000, 1_000_000)): Promise<string> {
  for (let i = 0; i < ESSAIS; i++) {
    const numero = `AL-${tirer()}`;
    if (!(await pris(numero))) return numero;
  }
  throw new Error("Aucun numéro de commande libre après plusieurs tirages.");
}

/** « al 482 913 », « 482913 » ou « AL-482913 » → « AL-482913 ». Les anciens numéros (lettres et chiffres) passent aussi. `null` : rien qui y ressemble. */
export function normaliserNumero(saisie: string): string | null {
  const brut = saisie.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^AL/, "");
  return /^[A-Z0-9]{1,16}$/.test(brut) ? `AL-${brut}` : null;
}
