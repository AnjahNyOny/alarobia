"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth";
import { sortirDeLaCorbeille } from "@/lib/corbeille";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";

/** Bouton « Rétablir » qui suit une suppression. */
export async function retablir(jeton: string): Promise<FormState> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  if (typeof jeton !== "string" || !(await sortirDeLaCorbeille(db, jeton))) return { error: t("restoreFailed") };
  revalidatePath("/", "layout");
  return { ok: true, message: tn("restored") };
}
