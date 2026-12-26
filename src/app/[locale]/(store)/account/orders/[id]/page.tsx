import { redirectTo } from "@/i18n/server";

/** Ancienne adresse d'une commande dans l'espace client : le suivi est le même pour tous. */
export default async function AccountOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return redirectTo(`/order/${(await params).id}`);
}
