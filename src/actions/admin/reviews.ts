"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { mettreALaCorbeille, type ActionResult } from "@/lib/corbeille";

export async function setReviewStatus(id: string, status: "PUBLISHED" | "HIDDEN") {
  await requireAdmin();
  if (status !== "PUBLISHED" && status !== "HIDDEN") return;
  // `updateMany` : un avis supprimé dans un autre onglet n'est pas une panne, la page se met à jour.
  await db.review.updateMany({ where: { id }, data: { status } });
  revalidatePath("/", "layout");
}

export async function deleteReview(id: string): Promise<ActionResult> {
  await requireAdmin();
  const tn = await getTranslations("admin.notices");
  const ligne = await db.review.findUnique({ where: { id } });
  // Déjà supprimé dans un autre onglet : le résultat voulu est là.
  if (ligne) await db.review.deleteMany({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: tn("reviewDeleted"), jeton: ligne ? await mettreALaCorbeille("avis", ligne) : undefined };
}
