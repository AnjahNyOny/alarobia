"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { cocherArticle, validerCommande, type ResultatAtelier } from "@/lib/a-fabriquer";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";

async function repondre(resultat: ResultatAtelier): Promise<FormState> {
  // Le client voit l'étape « Fabriquée » dans son suivi ; après un refus, le vendeur voit ce qui a changé sans recharger.
  revalidatePath("/", "layout");
  return resultat === "ok" ? { ok: true } : { error: (await getTranslations("admin.errors"))(`atelier.${resultat}`) };
}

export async function cocherObjet(itemId: string, fait: boolean): Promise<FormState> {
  await requireAdmin();
  return repondre(await cocherArticle(db, String(itemId), fait === true));
}

export async function validerHarona(orderId: string, prete: boolean): Promise<FormState> {
  await requireAdmin();
  return repondre(await validerCommande(db, String(orderId), prete === true));
}
