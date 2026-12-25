"use server";

import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { addCartLine, addResultState, readCartEntries } from "@/lib/cart";
import { visibleProductWhere } from "@/lib/catalog";
import { MAX_ORDER_CENTS } from "@/lib/constants";
import { FACES, FORMAT_CREATION } from "@/lib/creations/format";
import { CUSTOM_FILE } from "@/lib/customization";
import { db } from "@/lib/db";
import { photosDe } from "@/lib/etabli/commande";
import { devisServeur } from "@/lib/etabli/prix-serveur";
import { produitEtabli } from "@/lib/etabli/produit";
import { relireCreation } from "@/lib/etabli/relire";
import type { FormState } from "@/lib/form";
import { formatPrice } from "@/lib/format";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { uploadExists } from "@/lib/storage";
import { requiredError, sameColor } from "@/lib/variant-choice";

// Trente ajouts par adresse et par dizaine de minutes (une adresse peut être partagée par plusieurs clients mobiles).
const allow = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

/** Le fichier a-t-il bien été enregistré par le point d'envoi ? Le nom seul ne prouve rien. */
async function recu(nom: unknown): Promise<string | null> {
  return typeof nom === "string" && CUSTOM_FILE.test(nom) && (await uploadExists(nom)) ? nom : null;
}

/**
 * Ajoute au panier une création de L'établi. Tout ce qui vient du navigateur est relu contre le produit : la case de
 * stock, la création, les fichiers déjà envoyés par `/api/customizer/upload`. Le prix est recalculé ; s'il n'est pas celui
 * que le client a vu (`prixVu`), rien n'est ajouté et `prixCents` donne le nouveau.
 */
export async function ajouterCreation(input: {
  productId: string;
  variantId?: string;
  quantity: number;
  creation: unknown;
  /** Prix unitaire affiché au client, en unités mineures. */
  prixVu: number;
  /** Personnalisation rouverte depuis le panier : sa ligne est remplacée par celle-ci. */
  remplace?: string;
  /** Une face sans calque n'a pas d'entrée ; un objet seulement tressé n'a que l'aperçu du devant (`impression` vide). */
  fichiers: { devant?: { apercu: string; impression: string }; dos?: { apercu: string; impression: string } };
}): Promise<FormState & { prixCents?: number }> {
  const t = await getTranslations("creation.erreurs");
  if (!allow(clientIp(await headers()))) return { error: t("debit") };

  const product = await db.product.findFirst({
    where: { AND: [visibleProductWhere(), { id: String(input.productId) }] },
    include: { variants: { orderBy: { position: "asc" } }, printAreas: true },
  });
  const produit = product && produitEtabli(product);
  if (!produit) return addResultState({ ok: false, reason: "unavailable" });

  const variant = produit.cases.find((v) => v.id === input.variantId);
  if (produit.cases.length > 0 && !input.variantId) return addResultState({ ok: false, reason: requiredError(produit.cases) });
  if (input.variantId && !variant) return addResultState({ ok: false, reason: "unavailable" });
  if (variant?.stock === 0) return addResultState({ ok: false, reason: "outOfStock" });

  const lue = relireCreation(produit, input.creation);
  if (!lue.ok) return { error: t(lue.erreur) };
  const { creation } = lue;
  // L'objet sort de cette case : sa couleur est celle de la création.
  if (!sameColor(creation.couleur, variant?.color ?? "")) return { error: t("couleurCase") };
  for (const { fichier } of photosDe(creation)) if (!(await recu(fichier))) return { error: t("photoPerdue") };

  const { unitaireCents } = devisServeur(produit, creation, variant?.label ?? "");
  const prix = async (cents: number) => formatPrice(cents, (await getSettings()).currency, await getLocale());
  if (unitaireCents > MAX_ORDER_CENTS) return { error: t("plafond", { montant: await prix(MAX_ORDER_CENTS) }) };
  if (unitaireCents !== input.prixVu) return { error: t("prix", { prix: await prix(unitaireCents) }), prixCents: unitaireCents };

  const remplace = typeof input.remplace === "string" ? input.remplace : undefined;
  const cible = { id: produit.id, ...(variant && { v: variant.id }) };
  const data = JSON.stringify(creation);
  // La même création dans la même case : sa ligne augmente. Une autre taille a sa propre surface, donc ses propres fichiers.
  const auPanier = (await readCartEntries()).flatMap((e) => (e.id === produit.id && e.v === variant?.id && e.c ? [e.c] : []));
  const existante = auPanier.length ? await db.customization.findFirst({ where: { id: { in: auPanier }, productId: produit.id, format: FORMAT_CREATION, data }, select: { id: true } }) : null;
  if (existante) return addResultState(await addCartLine({ ...cible, c: existante.id }, input.quantity, remplace));

  const dessinees = FACES.filter((f) => creation[f].calques.length > 0);
  const vues = dessinees.length > 0 ? dessinees : (["devant"] as const);
  const envois = await Promise.all(vues.map(async (f) => ({ apercu: await recu(input.fichiers?.[f]?.apercu), impression: await recu(input.fichiers?.[f]?.impression) })));
  if (envois.some((e) => !e.apercu || (dessinees.length > 0 && !e.impression))) return { error: t("fichiers") };
  const [premiere, seconde] = envois;

  const { id } = await db.customization.create({
    data: {
      productId: produit.id,
      format: FORMAT_CREATION,
      data,
      side: vues[0] === "dos" ? "back" : "front",
      color: creation.couleur,
      preview: premiere.apercu,
      previewBack: seconde?.apercu ?? null,
      print: dessinees.length > 0 ? premiere.impression : null,
      printBack: seconde?.impression ?? null,
    },
  });
  const ajout = await addCartLine({ ...cible, c: id }, input.quantity, remplace);
  if (!ajout.ok) await db.customization.delete({ where: { id } });
  return addResultState(ajout);
}
