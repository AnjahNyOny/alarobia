"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { notifyStatusChange } from "@/lib/mail/notify";
import { avancer, type Geste, type Issue } from "@/lib/order-status";

/** Clé de `admin.errors` pour chaque refus. */
const REFUS: Record<Exclude<Issue, "ok">, string> = { notFound: "orderNotFound", changed: "orderChanged", notReady: "orderNotReady", started: "orderStarted" };

async function faire(id: string, geste: Geste, trackingNumber?: string | null): Promise<FormState> {
  // L'e-mail au client part après la réponse, seulement si la commande a vraiment avancé.
  const issue = await avancer(db, String(id), geste, { trackingNumber, prevenir: (from, to) => after(() => notifyStatusChange(db, id, { from, to })) });
  // Toute la mise en page : le menu, le suivi du client et, après un refus, l'état réel de la commande.
  revalidatePath("/", "layout");
  return issue === "ok" ? { ok: true } : { error: (await getTranslations("admin.errors"))(REFUS[issue]) };
}

/** Gestes sans saisie, en un clic. « envoyer » passe par `envoyerCommande`, « annuler » et « retour » par `annulerCommande`. */
const SIMPLES = ["payer", "livrer", "rembourser", "pasPayee", "pasPartie", "pasLivree", "pasRemboursee"] as const satisfies readonly Geste[];

export async function avancerCommande(id: string, geste: (typeof SIMPLES)[number]): Promise<FormState> {
  await requireAdmin();
  return faire(id, z.enum(SIMPLES).parse(geste));
}

/** « C'est arrivé » depuis l'accueil du back-office, où rien d'autre que ce message ne dit la suite. */
export async function markPaid(id: string): Promise<FormState> {
  await requireAdmin();
  const res = await faire(id, "payer");
  return res.ok ? { ...res, message: (await getTranslations("admin.notices"))("paymentConfirmed") } : res;
}

/** Annule une commande encore là, ou un colis revenu. Une page qui n'est plus à jour ne choisit pas à la place du vendeur : le geste est refusé. */
export async function annulerCommande(id: string, geste: "annuler" | "retour"): Promise<FormState> {
  await requireAdmin();
  const res = await faire(id, geste === "retour" ? "retour" : "annuler");
  return res.ok ? { ...res, message: (await getTranslations("admin.notices"))("orderCancelled") } : res;
}

const SUIVI_MAX = 60;
const lireSuivi = (formData: FormData) => z.string().trim().max(SUIVI_MAX).safeParse(formData.get("trackingNumber") ?? "");
const suiviTropLong = async (): Promise<FormState> => ({ fieldErrors: { trackingNumber: (await getTranslations("admin.errors"))("tooLong", { max: SUIVI_MAX }) } });

/** Le livreur est passé : la commande part, avec son numéro de suivi s'il y en a un. */
export async function envoyerCommande(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const suivi = lireSuivi(formData);
  return suivi.success ? faire(id, "envoyer", suivi.data || null) : suiviTropLong();
}

/** Numéro de suivi reçu après le départ du colis : le client le voit dans son suivi, aucun e-mail ne repart. */
export async function noterSuivi(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const suivi = lireSuivi(formData);
  if (!suivi.success) return suiviTropLong();
  const { count } = await db.order.updateMany({ where: { id: String(id), status: "SHIPPED" }, data: { trackingNumber: suivi.data || null } });
  revalidatePath("/", "layout");
  return count > 0 ? { ok: true, message: (await getTranslations("admin.notices"))("trackingSaved") } : { error: (await getTranslations("admin.errors"))("orderChanged") };
}
