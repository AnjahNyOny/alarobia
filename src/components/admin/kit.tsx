import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, Search } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Pièces communes des écrans du back-office, d'après les maquettes validées : bande de couleur, filtres, pastilles, tableaux.
 * Une couleur par groupe du menu : orange (Aujourd'hui), jaune (Ventes), rose (Catalogue), ciel (Faire savoir), lilas (Boutique).
 */
const FONDS = { orange: "bg-orange", jaune: "bg-jaune", rose: "bg-rose", ciel: "bg-ciel", lilas: "bg-lilas" };
const OMBRES = {
  orange: "shadow-[0_0_0_100vmax_var(--orange)]",
  jaune: "shadow-[0_0_0_100vmax_var(--jaune)]",
  rose: "shadow-[0_0_0_100vmax_var(--rose)]",
  ciel: "shadow-[0_0_0_100vmax_var(--ciel)]",
  lilas: "shadow-[0_0_0_100vmax_var(--lilas)]",
};
export type Fond = keyof typeof FONDS;

/** Section colorée d'un bord à l'autre du contenu : les marges de la mise en page sont reprises, l'ombre couvre le reste sans élargir la page. */
export function PleineLargeur({ fond, className, children, ...props }: { fond: Fond } & React.ComponentProps<"section">) {
  return (
    <section {...props} className={cn("-mx-5 px-5 [clip-path:inset(0_-100vmax)] md:-mx-11 md:px-11", FONDS[fond], OMBRES[fond], className)}>
      {children}
    </section>
  );
}

/** Bouton noir à bord, plein noir au survol, transparent sur la couleur. */
export const boutonBord = cn(buttonVariants({ variant: "outline", size: "xl" }), "border-2 border-foreground bg-transparent text-base font-semibold hover:bg-foreground hover:text-background");
export const boutonNoir = cn(buttonVariants({ size: "xl" }), "text-base font-semibold");
/** Action discrète en texte souligné, avec une hauteur de 44 px. */
export const lienTexte = "inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold underline decoration-[1.5px] underline-offset-4 hover:decoration-[3px]";

/**
 * Haut de page : titre, phrase, boutons à droite (`children`). `dessous` : suite de la bande, sous le titre (étapes, chiffres).
 * `petit` : titre long (nom d'un client, objet d'une lettre).
 */
export function Bande({ fond, titre, texte, retour, children, dessous }: { fond: Fond; titre: React.ReactNode; texte?: React.ReactNode; retour?: { href: string; label: string }; children?: React.ReactNode; dessous?: React.ReactNode }) {
  return (
    <header className={cn("-mx-5 -mt-6.5 px-5 pb-6.5 [clip-path:inset(0_-100vmax)] md:-mx-11 md:-mt-9 md:px-11 md:pb-8.5", retour ? "pt-2.5 md:pt-5.5" : "pt-7 md:pt-11", FONDS[fond], OMBRES[fond])}>
      {retour && (
        <Link href={retour.href} className="-ml-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-full pr-2 font-semibold">
          <ChevronLeft className="size-5" aria-hidden /> {retour.label}
        </Link>
      )}
      <div className="flex flex-col gap-4.5 md:flex-row md:items-end md:justify-between md:gap-10">
        <div className="min-w-0">
          <h1 className="display text-[3.125rem] wrap-anywhere md:text-[4rem] xl:text-[5.5rem]">{titre}</h1>
          {texte && <p className="mt-3 max-w-160 text-[1.0625rem] leading-snug md:mt-4 md:text-lg">{texte}</p>}
        </div>
        {children && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{children}</div>}
      </div>
      {dessous}
    </header>
  );
}

/** Titre de section : la même graisse que le titre de page, en plus petit. */
export function Titre({ children, note, className, ...props }: { note?: React.ReactNode } & React.ComponentProps<"h2">) {
  return (
    <div className={className}>
      <h2 {...props} className="display text-4xl md:text-[2.75rem]">
        {children}
      </h2>
      {note && <p className="mt-2.5 text-[1.0625rem] leading-snug">{note}</p>}
    </div>
  );
}

/** Panneau de couleur à côté d'une liste (formulaire d'ajout ou de modification). `titre` en `h2`. */
export function Volet({ fond, titre, children, className, ...props }: { fond: Fond; titre?: React.ReactNode } & Omit<React.ComponentProps<"section">, "title">) {
  return (
    <section {...props} className={cn("min-w-0 rounded-[2.5rem] px-5.5 py-7 md:px-7 md:py-7.5", FONDS[fond], className)}>
      {titre && <h2 className="display mb-5 text-[2.25rem] leading-[0.95] wrap-anywhere">{titre}</h2>}
      {children}
    </section>
  );
}

/** Filtres en pastilles : des liens, l'état vit dans l'adresse. Sur téléphone, la rangée défile sur le côté. */
export function Puces({ puces, current, label }: { puces: { value: string; label: string; href: string; count?: number }[]; current: string; label?: string }) {
  const t = useTranslations("admin.common");
  return (
    <nav aria-label={label ?? t("filter")} className="relative -mx-5 overflow-x-auto px-5 py-1.5 [scrollbar-width:none] md:-mx-1.5 md:px-1.5">
      <ul className="flex gap-2">
        {puces.map((p) => {
          const active = p.value === current;
          return (
            <li key={p.value}>
              <Link
                href={p.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-11.5 items-center gap-1.5 rounded-full border-2 border-foreground px-4.5 font-semibold whitespace-nowrap transition-colors", active ? "bg-foreground text-background" : "hover:bg-muted")}
              >
                {p.label}
                {p.count != null && <span className="font-medium tabular-nums">{p.count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Recherche par formulaire GET : l'état vit dans l'adresse. `action` sans préfixe de langue ; `placeholder` sert de nom accessible. */
export function Recherche({ action, placeholder, defaultValue, hidden = {}, className }: { action: string; placeholder: string; defaultValue?: string; hidden?: Record<string, string | undefined>; className?: string }) {
  const locale = useLocale();
  return (
    <form action={`/${locale}${action}`} role="search" className={cn("relative w-full md:w-75", className)}>
      {Object.entries(hidden).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <Search className="pointer-events-none absolute top-1/2 left-4.5 size-5 -translate-y-1/2" strokeWidth={2.4} aria-hidden />
      <input name="q" type="search" defaultValue={defaultValue} placeholder={placeholder} aria-label={placeholder} className="h-11.5 w-full min-w-0 rounded-full border-2 border-foreground bg-white pr-4 pl-11.5 text-base font-medium placeholder:text-muted-foreground" />
    </form>
  );
}

const TONS = {
  orange: "bg-orange",
  bord: "border-2 border-foreground",
  jaune: "bg-jaune",
  lilas: "bg-lilas",
  bleu: "bg-bleu text-white",
  vert: "bg-[#ddf3e8] text-[#0a5a39]",
  gris: "bg-[#ececec] text-[#444]",
};
export type Ton = keyof typeof TONS;

export function Pastille({ ton, className, children }: { ton: Ton; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex min-h-7.5 items-center rounded-full px-3.5 text-[0.9375rem] font-semibold whitespace-nowrap", TONS[ton], className)}>{children}</span>;
}

/**
 * Liste en lignes : tableau à partir de `lg`. Classes à poser sur un vrai `<table>` ; sur téléphone, chaque écran montre
 * sa propre liste (`lg:hidden`).
 */
export const tableau = "w-full border-separate border-spacing-0 text-[1.0625rem]";
export const enTete = "border-b-2 border-foreground pr-3.5 pb-3 text-left text-[0.9375rem] font-semibold text-muted-foreground";
export const cellule = "border-b border-border py-3.5 pr-3.5 align-middle";
/** Nom en tête de ligne ; `after:inset-0` rend toute la ligne cliquable (la ligne est `relative`). */
export const lienLigne = "text-[1.1875rem] font-bold tracking-[-0.02em] underline decoration-[1.5px] underline-offset-[5px] after:absolute after:inset-0 hover:decoration-[3px]";

/** Page suivante et précédente, sous une liste. Rien quand tout tient sur une page. */
export function Pages({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  const t = useTranslations("admin.common");
  if (pages <= 1) return null;
  return (
    <nav aria-label={t("pagination")} className="mt-6.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
      {page > 1 && (
        <Link href={href(page - 1)} className={boutonBord}>
          {t("previous")}
        </Link>
      )}
      {page < pages && (
        <Link href={href(page + 1)} className={boutonBord}>
          {t("next")}
        </Link>
      )}
      <p className="text-muted-foreground tabular-nums">{t("page", { page, pages })}</p>
    </nav>
  );
}

/** Liste vide : une phrase, et de quoi continuer. */
export function Vide({ titre, texte, children }: { titre: string; texte?: string; children?: React.ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 py-10">
      <p className="text-[1.375rem] font-bold tracking-[-0.02em]">{titre}</p>
      {texte && <p className="max-w-130 text-[1.0625rem] leading-snug">{texte}</p>}
      {children}
    </div>
  );
}
