"use client";

import Image from "next/image";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Download } from "lucide-react";
import { toast } from "sonner";
import { cocherObjet, validerHarona } from "@/actions/admin/atelier";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import type { FormState } from "@/lib/form";
import type { Technique } from "@/lib/techniques";
import { cn } from "@/lib/utils";
import { Bande, boutonBord, boutonNoir, Puces, Vide } from "./kit";

/** Un article à fabriquer, déjà écrit dans la langue de l'interface. `commande` : son identifiant ; `nom` : pour qui. */
export type ObjetAtelier = {
  id: string;
  commande: string;
  nom: string;
  objet: string;
  image: string | null;
  /** Aperçu de L'établi, sur fond transparent ; sinon une photo, dans un cadre. */
  detoure: boolean;
  quantite: number;
  techniques: Technique[];
  variante: string | null;
  fabrication: string;
  retard: boolean;
  jour: string | null;
  /** « Commencez par la broderie de Soa… », montré quand c'est l'objet le plus pressé. */
  conseil: string | null;
  fichiers: { href: string; label: string }[];
  fait: boolean;
};
export type CommandeAtelier = { id: string; numero: string; nom: string; prete: boolean };
export type FiltreAtelier = "tout" | Technique | "termines";

type Etat = { objets: ObjetAtelier[]; commandes: CommandeAtelier[] };
type Geste = { type: "cocher"; id: string; fait: boolean } | { type: "valider"; id: string; prete: boolean };

/** Ce que le serveur fera (src/lib/a-fabriquer.ts), montré tout de suite : décocher un objet retire la validation. */
function appliquer(etat: Etat, geste: Geste): Etat {
  if (geste.type === "valider") return { ...etat, commandes: etat.commandes.map((c) => (c.id === geste.id ? { ...c, prete: geste.prete } : c)) };
  const objet = etat.objets.find((o) => o.id === geste.id);
  return {
    objets: etat.objets.map((o) => (o.id === geste.id ? { ...o, fait: geste.fait } : o)),
    commandes: geste.fait ? etat.commandes : etat.commandes.map((c) => (c.id === objet?.commande ? { ...c, prete: false } : c)),
  };
}

const visible = (o: ObjetAtelier, filtre: FiltreAtelier) => filtre === "tout" || (filtre === "termines" ? o.fait : o.techniques.includes(filtre));
const exemplaires = (objets: ObjetAtelier[]) => objets.reduce((n, o) => n + o.quantite, 0);

const petit = "h-11 px-4.5 text-base font-semibold";
const vert = "border-2 border-[#0a6b44] bg-[#0a6b44] bg-clip-border text-white hover:bg-[#075234] hover:text-white";
/** Temps laissé au navigateur entre deux téléchargements : plus serrés, il en perd. */
const PAUSE = 700;

/** L'atelier : chaque objet se coche, puis la commande entière se valide. */
export function AFabriquer({ objets: recus, commandes: recues, urgence, filtre }: { objets: ObjetAtelier[]; commandes: CommandeAtelier[]; urgence: string[]; filtre: FiltreAtelier }) {
  const t = useTranslations("admin.make");
  const [{ objets, commandes }, agir] = useOptimistic({ objets: recus, commandes: recues }, appliquer);
  const [, start] = useTransition();
  const [enCours, setEnCours] = useState(false);
  const lien = useRef<HTMLAnchorElement>(null);

  // Une carte cochée reste à sa place, sous le doigt et sous le focus : la liste ne se range qu'en changeant de filtre ou de page.
  const montres = recus.filter((o) => visible(o, filtre)).map((o) => o.id);
  const [range, setRange] = useState({ filtre, ids: montres });
  if (range.filtre !== filtre) setRange({ filtre, ids: montres });
  const ordre = range.filtre === filtre ? range.ids : montres;
  const parId = new Map(objets.map((o) => [o.id, o]));
  const cartes = [...new Set([...ordre, ...montres])].flatMap((id) => parId.get(id) ?? []);

  const faire = (geste: Geste, action: () => Promise<FormState>) =>
    start(async () => {
      agir(geste);
      const res = await action();
      if (res.error) toast.error(res.error);
    });

  const restants = objets.filter((o) => !o.fait);
  const reste = exemplaires(restants);
  const total = exemplaires(objets);
  const faits = total - reste;
  const aValider = commandes.filter((c) => !c.prete).length;
  const premier = parId.get(urgence.find((id) => parId.get(id)?.fait === false) ?? "");
  const fichiers = restants.flatMap((o) => o.fichiers);
  const phrase = reste === 0 ? (aValider > 0 ? t("finiValider", { n: aValider }) : t("finiPrets", { n: commandes.length })) : [faits > 0 && t("avancee", { faits, total }), premier?.conseil].filter(Boolean).join(" ");

  async function toutTelecharger() {
    if (enCours || !lien.current) return;
    setEnCours(true);
    toast.success(t("telechargementsLances", { n: fichiers.length }));
    for (const [i, { href }] of fichiers.entries()) {
      if (i > 0) await new Promise((r) => setTimeout(r, PAUSE));
      if (!lien.current) return;
      lien.current.href = href;
      lien.current.click();
    }
    setEnCours(false);
  }

  const compter = (technique: Technique) => exemplaires(restants.filter((o) => o.techniques.includes(technique)));
  const href = (f: FiltreAtelier) => (f === "tout" ? "/admin/make" : `/admin/make?filter=${f}`);
  const tressage = filtre === "tressage" || objets.some((o) => o.techniques.includes("tressage"));
  const puces = [
    { value: "tout", count: reste },
    { value: "impression", count: compter("impression") },
    { value: "broderie", count: compter("broderie") },
    ...(tressage ? [{ value: "tressage", count: compter("tressage") }] : []),
    { value: "termines", count: faits },
  ].map((p) => ({ ...p, label: t(`filtres.${p.value}` as "filtres.tout"), href: href(p.value as FiltreAtelier) }));

  const lesCommandes = (className: string) => (
    <section className={className}>
      <h2 className="display text-[2rem] lg:text-[2.125rem]">{t("commandes")}</h2>
      <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] lg:mt-4.5 lg:grid-cols-3 lg:gap-7">
        {commandes.map((c) => {
          const siens = objets.filter((o) => o.commande === c.id);
          const complet = siens.every((o) => o.fait);
          return (
            <li key={c.id} className="flex items-center justify-between gap-3.5 border-t border-border py-3.5 text-[1.0625rem] leading-[1.3] lg:border-t-2 lg:border-foreground lg:pt-4 lg:pb-0">
              <div className="min-w-0">
                <Link href={`/admin/orders/${c.id}`} className="relative text-[1.3125rem] font-bold tracking-[-0.02em] underline decoration-[1.5px] underline-offset-4 wrap-anywhere after:absolute after:-inset-x-2 after:-inset-y-2.5 hover:decoration-[3px]">
                  {c.nom}
                </Link>
                <p>{c.prete ? t("prete") : complet ? t("toutCoche") : t("coches", { faits: exemplaires(siens.filter((o) => o.fait)), total: exemplaires(siens) })}</p>
              </div>
              <button
                type="button"
                aria-pressed={c.prete}
                aria-label={t(c.prete ? "valideeDe" : "validerDe", { etat: t(c.prete ? "validee" : "valider"), numero: c.numero, nom: c.nom })}
                disabled={!complet}
                onClick={() => faire({ type: "valider", id: c.id, prete: !c.prete }, () => validerHarona(c.id, !c.prete))}
                className={cn(boutonNoir, petit, "shrink-0 cursor-pointer disabled:cursor-default disabled:bg-[#e4e4e4] disabled:text-[#666] disabled:opacity-100", c.prete && vert)}
              >
                {t(c.prete ? "validee" : "valider")}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <>
      <Bande
        fond="jaune"
        titre={reste === 0 ? t("fini") : t("title", { n: reste })}
        texte={phrase}
        dessous={
          <div role="progressbar" aria-label={t("progression")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={faits} className="mt-6.5 flex gap-1.5">
            {total <= 16 ? (
              Array.from({ length: total }, (_, i) => <span key={i} className={cn("h-4 min-w-0 flex-1 rounded-full border-2 border-foreground transition-colors", i < faits && "bg-foreground")} />)
            ) : (
              <span className="h-4 flex-1 overflow-hidden rounded-full border-2 border-foreground">
                <span className="block h-full bg-foreground transition-[width]" style={{ width: `${(100 * faits) / total}%` }} />
              </span>
            )}
          </div>
        }
      >
        <button type="button" disabled={fichiers.length === 0} aria-disabled={enCours || undefined} onClick={toutTelecharger} className={cn(boutonNoir, "cursor-pointer disabled:cursor-default aria-disabled:opacity-60")}>
          <Download className="size-5" strokeWidth={2.4} aria-hidden /> {t("telecharger", { n: fichiers.length })}
        </button>
        <a ref={lien} download hidden />
      </Bande>

      {lesCommandes("mt-9 mb-11.5 max-lg:hidden")}

      <div className="mt-6.5 lg:mt-0">
        <Puces puces={puces} current={filtre} label={t("filtre")} />
      </div>
      {cartes.length === 0 ? (
        <Vide titre={t("videFiltre")} />
      ) : (
        <ul className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-8.5 md:mt-8.5 md:grid-cols-3 md:gap-y-12.5 xl:grid-cols-4">
          {cartes.map((o) => (
            <Carte key={o.id} objet={o} onCocher={() => faire({ type: "cocher", id: o.id, fait: !o.fait }, () => cocherObjet(o.id, !o.fait))} />
          ))}
        </ul>
      )}

      {lesCommandes("mt-13 lg:hidden")}
    </>
  );
}

function Carte({ objet: o, onCocher }: { objet: ObjetAtelier; onCocher: () => void }) {
  const t = useTranslations("admin.make");
  const commande = (chunks: React.ReactNode) => (
    <Link href={`/admin/orders/${o.commande}`} className="relative font-semibold underline underline-offset-[3px] wrap-anywhere after:absolute after:-inset-x-2.5 after:-inset-y-2.5 hover:decoration-[3px]">
      {chunks}
    </Link>
  );
  return (
    <li className="flex min-w-0 items-center gap-4.5 md:flex-col md:items-stretch">
      <div className={cn("relative size-34 shrink-0 transition-opacity max-[359px]:size-26 md:h-59 md:w-full", o.fait && "opacity-45")}>
        {o.image && (
          <Image src={o.image} alt="" fill sizes="(min-width: 768px) 236px, 136px" className={cn("object-contain md:object-left-bottom", !o.detoure && "rounded-2xl")} />
        )}
      </div>
      <div className="min-w-0 flex-1 text-[1.0625rem] leading-[1.35]">
        <h3 className="text-[1.3125rem] leading-tight font-bold tracking-[-0.02em] wrap-anywhere">{o.objet}</h3>
        {o.quantite > 1 && <p className="font-bold">{t("exemplaires", { n: o.quantite })}</p>}
        {o.variante && <p>{o.variante}</p>}
        <p>{o.fabrication}</p>
        <p>{o.jour ? t.rich("finir", { retard: o.retard && !o.fait ? "oui" : "non", jour: o.jour, nom: o.nom, commande }) : t.rich("finirSansDate", { nom: o.nom, commande })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={o.fait}
            aria-label={t("objetDe", { texte: t(o.fait ? "fabrique" : "fait"), objet: o.objet, nom: o.nom })}
            onClick={onCocher}
            className={cn(boutonBord, petit, "cursor-pointer gap-1.5 px-4", o.fait && vert)}
          >
            {o.fait && <Check className="size-4.5" strokeWidth={3} aria-hidden />}
            {t(o.fait ? "fabrique" : "fait")}
          </button>
          <Fichiers objet={o} />
        </div>
      </div>
    </li>
  );
}

const rond = cn(boutonBord, "size-11 shrink-0 cursor-pointer p-0");

/** Un fichier se télécharge en un clic ; plusieurs s'ouvrent en menu, chacun nommé. */
function Fichiers({ objet: { fichiers, objet, nom } }: { objet: ObjetAtelier }) {
  const t = useTranslations("admin.make");
  const icone = <Download className="size-5" strokeWidth={2.4} aria-hidden />;
  if (fichiers.length === 0) return null;
  if (fichiers.length === 1)
    return (
      <a href={fichiers[0].href} download aria-label={t("fichiers.un", { objet, nom })} className={rond}>
        {icone}
      </a>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={t("fichiers.plusieurs", { n: fichiers.length, objet, nom })} className={cn(rond, "w-auto px-3")}>
        {icone}
        <span aria-hidden className="tabular-nums">{fichiers.length}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-max max-w-[calc(100vw-2rem)] rounded-2xl p-1.5">
        {fichiers.map((f) => (
          <DropdownMenuItem key={f.href} render={<a href={f.href} download />} className="min-h-11 cursor-pointer gap-2.5 rounded-xl px-3 text-base font-semibold">
            {icone}
            {f.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
