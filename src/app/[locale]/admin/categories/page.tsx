import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { ImageProduit } from "@/components/admin/image-produit";
import { Bande, boutonNoir, lienTexte, Vide, Volet } from "@/components/admin/kit";
import { Deplacer, FormulaireRayon, VersFormulaire } from "@/components/admin/rayons";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORY_FIELDS, untranslatedFields } from "@/lib/localize";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.categories");
  return { title: t("metaTitle") };
}

const enPhrase = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { edit } = await searchParams;
  const [rayons, t, tc] = await Promise.all([
    db.category.findMany({
      // Même ordre que moveCategory, y compris à position égale.
      orderBy: [{ position: "asc" }, { id: "asc" }],
      include: {
        _count: { select: { products: true } },
        translations: true,
        // « ACTIVE » passe avant « ARCHIVED » et « DRAFT » : d'abord les produits que voient les clients.
        products: { orderBy: [{ status: "asc" }, { featured: "desc" }, { createdAt: "asc" }], take: 3, select: { id: true, customTemplate: true, customColors: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      },
    }),
    getTranslations("admin.categories"),
    getTranslations("admin.common"),
  ]);
  /** Langues où un champ rempli en français n'est pas traduit (même règle que la liste des produits). */
  const aTraduire = (r: (typeof rayons)[number]) => {
    const [en, mg] = ["en", "mg"].map((l) => untranslatedFields(r, r.translations.find((tr) => tr.locale === l), CATEGORY_FIELDS).length > 0);
    return en && mg ? "both" : en ? "en" : mg ? "mg" : null;
  };
  const ouvert = rayons.find((r) => r.id === edit);
  return (
    <>
      <Bande fond="rose" titre={t("title")} texte={t("description")}>
        <VersFormulaire id={null} className={boutonNoir}>
          <Plus className="size-5" aria-hidden /> {t("add")}
        </VersFormulaire>
      </Bande>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 pt-6.5 pb-6 md:pt-9 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 xl:gap-12">
        <div className="@container">
          {rayons.length === 0 ? (
            <Vide titre={t("emptyTitle")} texte={t("emptyText")} />
          ) : (
            <ul>
              {rayons.map((r, i) => {
                const langues = aTraduire(r);
                return (
                  <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 border-b border-[#dcdcdc] py-4 text-[1.0625rem] leading-snug @min-[42rem]:grid-cols-[3.25rem_minmax(0,1fr)_14.375rem_auto] @min-[42rem]:gap-5">
                    <Deplacer id={r.id} name={r.name} position={i + 1} total={rayons.length} className="col-start-2 row-start-1 @min-[42rem]:col-start-1 @min-[42rem]:flex-col" />
                    <div className="col-start-1 row-start-1 min-w-0 @min-[42rem]:col-start-2">
                      <h2 className="text-[1.625rem] leading-[1.15] font-[750] tracking-[-0.025em] wrap-anywhere">{r.name}</h2>
                      <p className="mt-1 text-muted-foreground">
                        {r.description && `${enPhrase(r.description)} `}
                        <span className="whitespace-nowrap">{t("products", { count: r._count.products })}</span>
                      </p>
                      {langues && <p className="text-base text-muted-foreground">{t(`toTranslate.${langues}`)}</p>}
                    </div>
                    <div className="flex min-h-11 min-w-0 items-center gap-2.5">
                      {r.products.map((p) => (
                        <ImageProduit key={p.id} produit={p} taille={62} className="max-h-16 max-w-13 @min-[42rem]:max-h-18 @min-[42rem]:max-w-15" photoClassName="size-12.5 @min-[42rem]:size-14.5" />
                      ))}
                    </div>
                    <VersFormulaire id={r.id} aria-label={t("edit", { name: r.name })} aria-current={r.id === ouvert?.id ? "true" : undefined} className={cn(lienTexte, "justify-self-end pr-1.5")}>
                      {tc("edit")}
                    </VersFormulaire>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Volet id="formulaire" data-rayon={ouvert?.id ?? ""} fond="rose" titre={ouvert ? t("editTitle", { name: ouvert.name }) : t("newTitle")} className="scroll-mt-20 self-start lg:scroll-mt-6">
          <FormulaireRayon key={ouvert?.id ?? "nouveau"} rayon={ouvert && { id: ouvert.id, name: ouvert.name, description: ouvert.description, products: ouvert._count.products, translations: ouvert.translations.map(({ locale, name, description }) => ({ locale, name, description })) }} />
        </Volet>
      </div>
    </>
  );
}
