import type { Address } from "@prisma/client";
import { useTranslations } from "next-intl";
import { logout } from "@/actions/auth";
import { Section } from "@/components/home/section";
import { LanguageSwitcher } from "@/components/store/language-switcher";
import { Link } from "@/i18n/navigation";
import { addressLines } from "@/lib/address";
import { lien, SECTION_COMPTE, TITRE_COMPTE } from "./styles";

export function Infos({ user, address }: { user: { name: string; email: string; phone: string | null }; address: Address | null }) {
  const t = useTranslations("account");
  const tc = useTranslations("common");
  return (
    <Section id="infos" fond="bg-white" className={SECTION_COMPTE} aria-labelledby="infos-titre">
      <h2 id="infos-titre" className={TITRE_COMPTE}>
        {t("infoTitle")}
      </h2>
      <div className="mt-6.5 grid grid-cols-[minmax(0,1fr)] gap-6 text-lg break-words lg:grid-cols-3 lg:gap-15 [&_h3]:font-bold">
        <div>
          <h3>{user.name}</h3>
          {user.phone && <p>{user.phone}</p>}
          <p>{user.email}</p>
        </div>
        <div>
          <h3>{t("addressTitle")}</h3>
          {address ? (
            <address className="not-italic">
              {addressLines(address).map((ligne, i) => (
                <span key={i} className="block">
                  {ligne}
                </span>
              ))}
            </address>
          ) : (
            <>
              <p>{t("addressNone")}</p>
              <Link href="/account/profile#adresse" className={lien}>
                {t("addressAdd")}
              </Link>
            </>
          )}
        </div>
        <div>
          <h3>{tc("language")}</h3>
          <LanguageSwitcher underlined linkClassName="inline-flex min-h-11 items-center text-lg" />
        </div>
      </div>
      <div className="mt-4.5 flex flex-wrap gap-x-6">
        <Link href="/account/profile" className={lien}>
          {t("edit")}
        </Link>
        <form action={logout}>
          <button type="submit" className={lien}>
            {t("signOut")}
          </button>
        </form>
      </div>
    </Section>
  );
}
