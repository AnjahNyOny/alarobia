"use client";

import { useTranslations } from "next-intl";
import { lien } from "@/components/account/styles";
import { Link, usePathname } from "@/i18n/navigation";

/** Les rubriques du compte. `creations` : le client en a au moins une, sinon la rubrique n'existe pas. */
export function AccountNav({ creations }: { creations: boolean }) {
  const t = useTranslations("account");
  const pathname = usePathname();
  const rubriques = [
    ...(creations ? [{ href: "/account#creations", titre: t("creationsTitle"), dedans: false }] : []),
    { href: "/account#commandes", titre: t("ordersTitle"), dedans: pathname.startsWith("/account/orders") },
    { href: "/account/wishlist", titre: t("wishlistTitle"), dedans: pathname === "/account/wishlist" },
    { href: "/account#infos", titre: t("infoTitle"), dedans: pathname === "/account/profile" },
  ];
  return (
    <nav aria-label={t("nav")}>
      <ul className="flex flex-wrap gap-x-6">
        {rubriques.map((r) => (
          <li key={r.href}>
            <Link href={r.href} aria-current={r.dedans ? (r.href === pathname ? "page" : "true") : undefined} className={`${lien} aria-[current]:decoration-3`}>
              {r.titre}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
