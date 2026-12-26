import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { getLocale, getTranslations } from "next-intl/server";
import { ListeCommandes, PlusAnciennes, type LigneCommande } from "@/components/admin/commandes";
import { Bande, boutonBord, boutonNoir, Puces, Recherche, Vide } from "@/components/admin/kit";
import { Link } from "@/i18n/navigation";
import { etatVendeur, GROUPES, jourCourt, rechercheCommandes, type Groupe } from "@/lib/a-fabriquer";
import { requireAdmin } from "@/lib/auth";
import { nomClient } from "@/lib/commande";
import { db } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { isMobileMoney, OPERATOR_NAME } from "@/lib/payment";
import { getSettings } from "@/lib/settings";
import { madagascarTime } from "@/lib/shipping";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("metaTitle") };
}

const PAR_PAGE = 15;
const LISTE = Object.keys(GROUPES) as Groupe[];
/** Anciennes adresses de la liste, une par statut : elles mènent au groupe qui le contient. */
const ANCIENS: Record<string, Groupe> = { PENDING: "paiement", PAID: "preparer", SHIPPED: "route", DELIVERED: "finies", CANCELLED: "finies", REFUNDED: "finies" };
const PROMISES = ["fabriquer", "emballer", "route"];

async function compter(recherche: Prisma.OrderWhereInput) {
  const nombres = await Promise.all(LISTE.map((g) => db.order.count({ where: { AND: [recherche, GROUPES[g]] } })));
  return Object.fromEntries(LISTE.map((g, i) => [g, nombres[i]])) as Record<Groupe, number>;
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const groupe = LISTE.find((g) => g === sp.status) ?? (sp.status && Object.hasOwn(ANCIENS, sp.status) ? ANCIENS[sp.status] : undefined);
  const q = String(sp.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(sp.page ?? "1") || 1);
  const recherche = rechercheCommandes(q);

  const [{ currency }, orders, nombres, attendus, aVerifier, aPreparer, exemple, t, locale] = await Promise.all([
    getSettings(),
    db.order.findMany({
      where: { AND: [recherche, groupe ? GROUPES[groupe] : {}] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAR_PAGE,
      take: PAR_PAGE,
      include: { items: { orderBy: { id: "asc" } } },
    }),
    compter(recherche),
    // La phrase de la bande dit tout le travail, quelle que soit la recherche.
    db.order.count({ where: { ...GROUPES.paiement, paymentReference: null } }),
    db.order.count({ where: { ...GROUPES.paiement, paymentReference: { not: null } } }),
    db.order.count({ where: GROUPES.preparer }),
    db.order.findFirst({ orderBy: { createdAt: "desc" }, select: { number: true } }),
    getTranslations("admin.orders"),
    getLocale(),
  ]);

  const aujourdhui = madagascarTime();
  const passee = (instant: Date) => {
    const la = madagascarTime(instant);
    const { proche } = jourCourt(la, aujourdhui, locale);
    const date = proche === "aujourdhui" ? t("today") : proche === "hier" ? t("yesterday") : formatDate(la, locale, la.getFullYear() === aujourdhui.getFullYear() ? "day" : "long");
    const pad = (n: number) => String(n).padStart(2, "0");
    return t("stamp", { date, h: locale === "fr" ? la.getHours() : pad(la.getHours()), m: pad(la.getMinutes()) });
  };
  const lignes: LigneCommande[] = orders.map((o) => {
    const etat = etatVendeur(o);
    return {
      id: o.id,
      numero: o.number,
      nom: nomClient(o),
      cadeau: o.gift ? o.fullName : null,
      articles: o.items.map(({ id, imageUrl, customization }) => ({ id, imageUrl, customization })),
      objets: o.items.reduce((n, i) => n + i.quantity, 0),
      passee: passee(o.createdAt),
      lieu: o.district.split(",")[0].trim() || o.city,
      etat,
      promise: o.estimatedDelivery && PROMISES.includes(etat) ? t("promised", { jour: jourCourt(o.estimatedDelivery, aujourdhui, locale).jour }) : null,
      total: formatPrice(o.totalCents, currency, locale),
      paiement: isMobileMoney(o.paymentMethod) ? OPERATOR_NAME[o.paymentMethod] : t("onDelivery"),
    };
  });

  const travail = [
    aVerifier > 0 && t("resume.verifier", { n: aVerifier }),
    attendus > 0 && t(aVerifier > 0 ? "resume.attendusSuite" : "resume.attendus", { n: attendus }),
    aPreparer > 0 && t("resume.preparer", { n: aPreparer }),
  ].filter(Boolean);
  const phrase = travail.join(", ");

  const href = (patch: { status?: string; page?: number }) => {
    const next = new URLSearchParams();
    if (patch.status) next.set("status", patch.status);
    if (q) next.set("q", q);
    if (patch.page && patch.page > 1) next.set("page", String(patch.page));
    return next.size ? `/admin/orders?${next}` : "/admin/orders";
  };
  const total = LISTE.reduce((n, g) => n + nombres[g], 0);
  const trouvees = groupe ? nombres[groupe] : total;
  // Hors recherche, « Toutes » et « Terminées » ne comptent que du passé : leur nombre n'aide pas.
  const puces = [
    { value: "", label: t("groupes.toutes"), href: href({}), count: q ? total : undefined },
    ...LISTE.map((g) => ({ value: g, label: t(`groupes.${g}`), href: href({ status: g }), count: g === "finies" && !q ? undefined : nombres[g] })),
  ];

  return (
    <>
      <Bande fond="jaune" titre={t("title")} texte={phrase ? `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}.` : t("resume.rien")}>
        <Link href="/admin/make" className={boutonNoir}>{t("voirFabriquer")}</Link>
      </Bande>
      <div className="mt-6.5 mb-2 grid grid-cols-[minmax(0,1fr)] gap-3 md:mt-9 lg:mb-7 xl:grid-cols-[minmax(0,1fr)_17rem] xl:items-center xl:gap-6">
        {/* Une recherche se fait dans toutes les commandes : le filtre choisi n'est pas renvoyé. */}
        <Recherche action="/admin/orders" placeholder={t("searchPlaceholder")} defaultValue={q} className="xl:order-last xl:w-full" />
        <Puces puces={puces} current={groupe ?? ""} />
      </div>
      {lignes.length > 0 ? (
        <>
          <ListeCommandes commandes={lignes} />
          <PlusAnciennes page={page} pages={Math.ceil(trouvees / PAR_PAGE)} href={(p) => href({ status: groupe, page: p })} />
        </>
      ) : q ? (
        <div className="grid justify-items-start gap-3.5 py-10">
          <p className="display text-[2.5rem]">{t("aucunNom")}</p>
          <p className="max-w-130 text-[1.0625rem] leading-snug">{t("aucunNomTexte", { exemple: exemple?.number.replace(/^AL-/, "") ?? "482913" })}</p>
          <Link href="/admin/orders" className={boutonBord}>{t("voirToutes")}</Link>
        </div>
      ) : groupe || page > 1 ? (
        <Vide titre={t("videGroupe")}>
          <Link href="/admin/orders" className={boutonBord}>{t("voirToutes")}</Link>
        </Vide>
      ) : (
        <Vide titre={t("emptyTitle")} texte={t("emptyText")} />
      )}
    </>
  );
}
