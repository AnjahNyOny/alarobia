import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { lien, SECTION_COMPTE, TITRE_COMPTE } from "@/components/account/styles";
import { Section } from "@/components/home/section";
import { AddressForm, PasswordForm, ProfileForm } from "@/components/store/auth-forms";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

function Rubrique({ id, titre, texte, children }: { id: string; titre: string; texte: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-8 pb-10 lg:grid-cols-2 lg:gap-20 lg:py-14">
      <div>
        <h2 id={`${id}-titre`} className={TITRE_COMPTE}>
          {titre}
        </h2>
        <p className="mt-3 max-w-md text-[1.0625rem] lg:text-lg">{texte}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default async function ProfilePage() {
  const user = await requireUser("/account/profile");
  const [address, t] = await Promise.all([db.address.findUnique({ where: { userId: user.id } }), getTranslations("account")]);
  return (
    <Section fond="bg-white" className={`${SECTION_COMPTE} pt-5 lg:pt-8`}>
      <Link href="/account" className={lien}>
        {t("back")}
      </Link>
      <Rubrique id="profil" titre={t("infoTitle")} texte={t("infoText")}>
        <ProfileForm name={user.name} phone={user.phone} email={user.email} />
      </Rubrique>
      <Rubrique id="adresse" titre={t("addressTitle")} texte={t("addressText")}>
        <AddressForm defaults={address ?? { fullName: user.name, phone: user.phone }} />
      </Rubrique>
      <Rubrique id="mot-de-passe" titre={t("passwordTitle")} texte={t("passwordText")}>
        <PasswordForm />
      </Rubrique>
    </Section>
  );
}
