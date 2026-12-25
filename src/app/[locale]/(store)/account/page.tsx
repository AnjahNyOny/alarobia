import { Commandes } from "@/components/account/commandes";
import { Creations } from "@/components/account/creations";
import { commandesDe, creationsDe } from "@/components/account/donnees";
import { Infos } from "@/components/account/infos";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export default async function AccountPage() {
  const user = await requireUser();
  const [creations, commandes, address, { currency }] = await Promise.all([creationsDe(user.id), commandesDe(user.id), db.address.findUnique({ where: { userId: user.id } }), getSettings()]);
  return (
    <>
      {creations.length > 0 && <Creations creations={creations} />}
      <Commandes commandes={commandes} currency={currency} />
      <Infos user={user} address={address} />
    </>
  );
}
