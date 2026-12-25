"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { MAX_ORDER_CENTS } from "@/lib/constants";
import { db, type Tx } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { mettreALaCorbeille, type ActionResult } from "@/lib/corbeille";
import { parseAmountToCents } from "@/lib/format";
import { invalid, type FormState } from "@/lib/form";
import { zoneSchema } from "@/lib/schemas";

/** Vrai si une autre zone que celle-ci est encore ouverte : la boutique doit toujours pouvoir livrer quelque part. */
async function anotherActiveZone(id: string | null) {
  return (await db.shippingZone.count({ where: { active: true, NOT: id ? { id } : undefined } })) > 0;
}

/** Verrouille les zones : deux clics simultanés passent l'un après l'autre. */
const lockZones = (tx: Tx) => tx.$queryRaw`SELECT "id" FROM "ShippingZone" ORDER BY "id" FOR UPDATE`;

export async function saveZone(id: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const parsed = zoneSchema(t).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, t("formInvalid"));
  const data = parsed.data;
  const clash = await db.shippingZone.findFirst({ where: { name: data.name, NOT: id ? { id } : undefined } });
  if (clash) return { error: t("formInvalid"), fieldErrors: { name: t("zoneTaken") } };
  if (id) {
    const { count } = await db.shippingZone.updateMany({ where: { id }, data });
    if (count === 0) return { error: t("zoneNotFound") };
  } else {
    // Une zone créée va en dernier.
    const { _max } = await db.shippingZone.aggregate({ _max: { position: true } });
    await db.shippingZone.create({ data: { ...data, position: (_max.position ?? -1) + 1 } });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? tn("zoneUpdated") : tn("zoneCreated") };
}

export async function deleteZone(id: string): Promise<ActionResult> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const zone = await db.shippingZone.findUnique({ where: { id } });
  if (!zone) return { error: t("zoneNotFound") };
  if (zone.active && !(await anotherActiveZone(id))) return { error: t("lastZone") };
  // Les commandes gardent le nom de la zone en copie : la suppression ne touche pas l'historique.
  await db.shippingZone.delete({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: tn("zoneDeleted"), jeton: await mettreALaCorbeille("zone", zone) };
}

export async function setZoneActive(id: string, active: boolean): Promise<FormState> {
  await requireAdmin();
  const t = await getTranslations("admin.errors");
  if (typeof active !== "boolean") return { error: t("formInvalid") };
  const error = await db.$transaction(async (tx) => {
    await lockZones(tx);
    if (!active && (await tx.shippingZone.count({ where: { active: true, NOT: { id } } })) === 0) return t("lastZone");
    const { count } = await tx.shippingZone.updateMany({ where: { id }, data: { active } });
    return count === 0 ? t("zoneNotFound") : null;
  });
  if (error) return { error };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Échange une zone avec sa voisine et renumérote l'ensemble. Au bord de la liste, rien ne bouge. */
export async function moveZone(id: string, direction: "up" | "down"): Promise<FormState> {
  await requireAdmin();
  const t = await getTranslations("admin.errors");
  const found = await db.$transaction(async (tx) => {
    await lockZones(tx);
    const zones = await tx.shippingZone.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true, position: true } });
    const from = zones.findIndex((z) => z.id === id);
    if (from < 0) return false;
    const [zone] = zones.splice(from, 1);
    zones.splice(Math.max(0, from + (direction === "up" ? -1 : 1)), 0, zone);
    for (const [position, z] of zones.entries()) if (z.position !== position) await tx.shippingZone.update({ where: { id: z.id }, data: { position } });
    return true;
  });
  if (!found) return { error: t("zoneNotFound") };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Livraison offerte : `open` (interrupteur) et `threshold` (montant). Éteinte, le seuil vaut zéro. */
export async function saveFreeShipping(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const [t, tn] = await Promise.all([getTranslations("admin.errors"), getTranslations("admin.notices")]);
  const cents = formData.get("open") === "on" ? parseAmountToCents(String(formData.get("threshold") ?? "")) : 0;
  if (formData.get("open") === "on" && !(cents > 0 && cents <= MAX_ORDER_CENTS)) {
    const message = t("thresholdInvalid");
    return { error: message, fieldErrors: { threshold: message } };
  }
  await db.storeSettings.upsert({ where: { id: 1 }, update: { freeShippingThresholdCents: cents }, create: { id: 1, freeShippingThresholdCents: cents } });
  revalidatePath("/", "layout");
  return { ok: true, message: cents > 0 ? tn("freeShippingSaved") : tn("freeShippingOff") };
}
