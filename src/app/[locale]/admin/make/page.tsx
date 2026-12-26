import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AFabriquer, type CommandeAtelier, type ObjetAtelier } from "@/components/admin/a-fabriquer";
import { Bande, boutonNoir } from "@/components/admin/kit";
import { Link } from "@/i18n/navigation";
import { EN_ATELIER, jourCourt, parUrgence, techniquesArticle, trierObjets } from "@/lib/a-fabriquer";
import { requireAdmin } from "@/lib/auth";
import { nomClient, prenomClient } from "@/lib/commande";
import { isColor, readOrderDesign } from "@/lib/customization";
import { db } from "@/lib/db";
import { lireCreationCommandee } from "@/lib/etabli/commande";
import { listItemFiles } from "@/lib/order-files";
import { mmToCm } from "@/lib/print-areas";
import { madagascarTime } from "@/lib/shipping";
import { makingDays, techniquesOf, type Days, type Technique } from "@/lib/techniques";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.make");
  return { title: t("metaTitle") };
}

const FILTRES = ["impression", "broderie", "tressage", "termines"] as const;
/** « S », « M », « 2XL » : une lettre seule se lit mal sans le mot « Taille ». */
const TAILLE_COURTE = /^\d?X{0,4}[SML]$/i;

export default async function MakePage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await requireAdmin();
  const { filter } = await searchParams;
  const [orders, t, tc, locale] = await Promise.all([
    db.order.findMany({ where: { ...EN_ATELIER, items: { some: { customization: { not: null } } } }, include: { items: { orderBy: { id: "asc" }, include: { product: true } } } }),
    getTranslations("admin.make"),
    getTranslations("customizer.colors"),
    getLocale(),
  ]);
  const aujourdhui = madagascarTime();
  const debutDuJour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());

  const commandes = orders.flatMap((o) => {
    const articles = o.items.map((item) => ({ item, techniques: techniquesArticle(item) })).filter((a) => a.techniques.length > 0);
    return articles.length > 0 ? [{ o, articles }] : [];
  });

  // Le prénom suffit, sauf si deux commandes en portent un même : nom entier, puis numéro.
  const compte = (nom: (c: (typeof commandes)[number]) => string, valeur: string) => commandes.filter((c) => nom(c) === valeur).length;
  const nommer = (c: (typeof commandes)[number]) => {
    const [prenom, nom] = [prenomClient(c.o), nomClient(c.o)];
    if (compte((x) => prenomClient(x.o), prenom) === 1) return prenom;
    return compte((x) => nomClient(x.o), nom) === 1 ? nom : `${nom} (${c.o.number})`;
  };

  const ecrireJours = ({ minDays, maxDays }: Days) => (maxDays === 0 ? "" : minDays < maxDays ? t("joursEntre", { min: minDays, max: maxDays }) : t("jours", { max: maxDays }));
  const ecrireJour = (date: Date) => {
    const { proche, jour } = jourCourt(date, aujourdhui, locale);
    return proche ? t(proche) : t("leJour", { jour });
  };

  const objets = commandes.flatMap((c) => {
    const nom = nommer(c);
    return c.articles.map(({ item, techniques }) => {
      const commandee = lireCreationCommandee(item.customization);
      const couleur = commandee?.creation.couleur ?? readOrderDesign(item.customization)?.design.color;
      const reglages = item.product && techniquesOf(item.product);
      const jours = reglages ? makingDays(reglages, techniques) : { minDays: 0, maxDays: 0 };
      // Celle qui retient l'objet le plus longtemps : c'est par elle qu'on commence.
      const principale = techniques.reduce<Technique>((long, x) => ((reglages?.[x]?.maxDays ?? 0) > (reglages?.[long]?.maxDays ?? 0) ? x : long), techniques[0]);
      const retard = item.makeBy !== null && item.makeBy < debutDuJour ? "oui" : "non";
      const jour = item.makeBy && ecrireJour(item.makeBy);
      const conseil = { technique: principale, nom, voyelle: /^[aeiouàâäéèêëîïôöùûü]/i.test(nom) ? "oui" : "non", retard, jour: jour ?? "", jours: ecrireJours(jours) };
      const taille = item.variantLabel && (TAILLE_COURTE.test(item.variantLabel) ? t("taille", { taille: item.variantLabel }) : item.variantLabel);
      const teinte = couleur && (isColor(couleur) ? tc(couleur) : couleur);
      const surface = commandee?.surface;
      const cm = (mm: number) => mmToCm(Math.round(mm), locale);
      const fichiers = listItemFiles(item);
      const photos = fichiers.filter((f) => f.kind.startsWith("image")).length;
      return {
        numero: c.o.number,
        aFinir: item.makeBy,
        fait: item.madeAt !== null,
        maxDays: jours.maxDays,
        id: item.id,
        commande: c.o.id,
        carte: {
          id: item.id,
          commande: c.o.id,
          fait: item.madeAt !== null,
          nom,
          objet: item.name,
          image: item.imageUrl,
          detoure: commandee !== null,
          quantite: item.quantity,
          techniques,
          variante: taille && teinte ? `${taille}, ${teinte.toLocaleLowerCase(locale)}` : (taille ?? teinte ?? null),
          fabrication: [techniques.map((x) => t(`techniques.${x}`)).join(", "), surface && t("surface", { largeur: cm(surface.widthMm), hauteur: cm(surface.heightMm) }), ecrireJours(jours)].filter(Boolean).join(", "),
          retard: retard === "oui",
          jour,
          conseil: jour ? t(conseil.jours ? "conseil" : "conseilCourt", conseil) : null,
          fichiers: fichiers.map((f) => ({
            href: `/api/admin/orders/${c.o.id}/items/${item.id}/${f.kind}`,
            label: f.kind === "print" ? t("fichiers.print", { broderie: techniques.includes("broderie") ? "oui" : "non" }) : f.kind === "print-front" || f.kind === "print-back" ? t(`fichiers.${f.kind}`) : photos > 1 ? t("fichiers.photoN", { n: f.index ?? 1 }) : t("fichiers.photo"),
          })),
        } satisfies ObjetAtelier,
      };
    });
  });

  if (objets.length === 0)
    return (
      <Bande fond="jaune" titre={t("vide")} texte={t("videTexte")}>
        <Link href="/admin/orders" className={boutonNoir}>{t("voirCommandes")}</Link>
      </Bande>
    );

  const parId = new Map(commandes.map((c) => [c.o.id, c]));
  const urgence = parUrgence(objets);
  const enCommandes: CommandeAtelier[] = [...new Set(urgence.map((o) => o.commande))].map((id) => {
    const { o } = parId.get(id)!;
    return { id, numero: o.number, nom: nommer(parId.get(id)!), prete: o.readyAt !== null };
  });
  const enObjets: ObjetAtelier[] = trierObjets(objets).map((o) => o.carte);

  return <AFabriquer objets={enObjets} commandes={enCommandes} urgence={urgence.map((o) => o.id)} filtre={FILTRES.find((f) => f === filter) ?? "tout"} />;
}
