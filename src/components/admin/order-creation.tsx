import Image from "next/image";
import { Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { jourCourt, techniquesArticle } from "@/lib/a-fabriquer";
import { FACES, type CreationClient, type Face } from "@/lib/creations/format";
import { POLICES } from "@/lib/creations/polices";
import { motsPeints } from "@/lib/creations/univers";
import { countImages, fontLabel, isColor, isPrinted, readOrderDesign, resolveColor, sideHasContent, type StoredOrderDesign } from "@/lib/customization";
import { PRINT_ZONES, printPixels } from "@/lib/customizer/layout";
import { lireCreationCommandee, type CreationCommandee } from "@/lib/etabli/commande";
import { techniqueDe } from "@/lib/etabli/resume";
import { listItemFiles } from "@/lib/order-files";
import { mmToCm } from "@/lib/print-areas";
import { madagascarTime } from "@/lib/shipping";
import { makingDays, techniquesOf, type TechniqueFields } from "@/lib/techniques";
import { cn } from "@/lib/utils";
import { Fait } from "./commande";
import { boutonBord, lienTexte } from "./kit";

const SIDE = { devant: "front", dos: "back" } as const satisfies Record<Face, string>;
type Calque = CreationClient[Face]["calques"][number];
type CalqueUnivers = Extract<Calque, { type: "univers" }>;
export type ArticleCommande = {
  id: string;
  name: string;
  imageUrl: string | null;
  printUrl: string | null;
  variantLabel: string | null;
  variantColor: string | null;
  customization: string | null;
  quantity: number;
  priceCents: number;
  productId: string | null;
  makeBy: Date | null;
  madeAt: Date | null;
  product: (TechniqueFields & { customTemplate: string }) | null;
};

/** Pastille de couleur suivie de son nom ou de son code. */
function Teinte({ color, name, className }: { color: string; name: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-2 whitespace-nowrap", className)}>
      <span aria-hidden className="size-4 shrink-0 translate-y-[0.15rem] rounded-full border border-foreground/40" style={{ background: resolveColor(color) }} />
      {name}
    </span>
  );
}

const Ligne = ({ nom, children }: { nom: string; children: React.ReactNode }) => (
  <>
    <dt className="text-muted-foreground">{nom}</dt>
    <dd className="min-w-0 wrap-anywhere">{children}</dd>
  </>
);
const LISTE = "grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5 leading-[1.4]";

/**
 * Un objet de la commande : son aperçu, ce qu'il faut pour le fabriquer, ses fichiers et « C'est fait ». Trois sortes :
 * création de L'établi, dessin de l'ancien outil, produit sans personnalisation.
 */
export async function Article({ item, commande, prix, nom, voyelle, cocher, prete }: { item: ArticleCommande; commande: string; prix: (cents: number) => string; /** Prénom de la personne qui a commandé. */ nom: string; voyelle: string; /** La commande est à l'atelier : ses objets se cochent. */ cocher: boolean; prete: boolean }) {
  const [t, tm, tc, tp, locale, couleur, face] = await Promise.all([
    getTranslations("admin.order.article"),
    getTranslations("admin.make"),
    getTranslations("admin.customization"),
    getTranslations("admin.order.custom"),
    getLocale(),
    getTranslations("customizer.colors"),
    getTranslations("customizer.sides"),
  ]);
  const commandee = lireCreationCommandee(item.customization);
  const ancien = commandee ? null : readOrderDesign(item.customization);
  const perso = commandee ?? ancien;
  const nomDe = (c: string) => (isColor(c) ? couleur(c) : c.toUpperCase());
  const techniques = techniquesArticle(item);
  const fichiers = listItemFiles(item);
  const photos = fichiers.filter((f) => f.kind.startsWith("image")).length;
  const nameId = `article-${item.id}`;

  const reglages = item.product && techniquesOf(item.product);
  const { minDays, maxDays } = reglages ? makingDays(reglages, techniques) : { minDays: 0, maxDays: 0 };
  const echeance = item.makeBy && jourCourt(item.makeBy, madagascarTime(), locale);
  const temps = [
    maxDays > 0 && (minDays < maxDays ? tm("joursEntre", { min: minDays, max: maxDays }) : tm("jours", { max: maxDays })),
    echeance && !item.madeAt && t("aFinir", { date: echeance.proche ? tm(echeance.proche) : tm("leJour", { jour: echeance.jour }) }),
  ].filter(Boolean);

  const teinte = commandee?.creation.couleur ?? ancien?.design.color ?? item.variantColor;
  const libelle = (f: (typeof fichiers)[number]) =>
    f.kind === "print"
      ? tm("fichiers.print", { broderie: techniques.includes("broderie") ? "oui" : "non" })
      : f.kind === "print-front" || f.kind === "print-back"
        ? tm(`fichiers.${f.kind}`)
        : photos > 1
          ? t("photoDeN", { n: f.index ?? 1, nom, voyelle })
          : t("photoDe", { nom, voyelle });

  const [premiere] = commandee ? FACES.filter((f) => commandee.creation[f].calques.length > 0) : ancien ? (sideHasContent(ancien.design.front) ? ["devant" as const] : ["dos" as const]) : [];
  const alt = (f: Face) => (perso ? tp("preview", { template: tc(`templates.${perso.template}`), side: face(SIDE[f]) }) : "");
  const apercus = [
    ...(item.imageUrl ? [{ src: item.imageUrl, alt: alt(premiere ?? "devant") }] : []),
    ...(perso?.previewBack ? [{ src: `/uploads/${perso.previewBack}`, alt: alt("dos") }] : []),
  ];

  return (
    <li data-item={item.id} data-customized={perso ? "" : undefined} className="border-t border-border py-7 first:border-t-0 @min-[33rem]:py-7.5">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 @min-[33rem]:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] @min-[41rem]:grid-cols-[16.25rem_minmax(0,1fr)] @min-[33rem]:gap-8.5">
        <div className={cn("flex justify-center gap-4", apercus.length > 1 && "@min-[33rem]:flex-col @min-[33rem]:items-center")}>
          {apercus.map(({ src, alt }) => (
            <div key={src} className={cn("relative aspect-square min-w-0", apercus.length > 1 ? "w-full max-w-45" : "w-full max-w-62", !commandee && "overflow-hidden rounded-2xl bg-muted")}>
              <Image src={src} alt={alt} fill sizes="250px" className={commandee || ancien ? "object-contain" : "object-cover"} />
            </div>
          ))}
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id={nameId} className="min-w-0 text-[1.625rem] leading-[1.1] font-bold tracking-[-0.025em] wrap-break-word">
              {item.productId ? (
                <Link href={`/admin/products/${item.productId}`} className="underline-offset-4 hover:underline">
                  {item.name}
                </Link>
              ) : (
                item.name
              )}
            </h2>
            <b className="shrink-0 text-xl font-bold whitespace-nowrap tabular-nums">{prix(item.quantity * item.priceCents)}</b>
          </div>
          <dl className={cn(LISTE, "mt-3.5 mb-4.5 text-[1.0625rem]")}>
            {item.quantity > 1 && (
              <Ligne nom={t("quantite")}>
                <b className="font-bold">{t("fois", { n: item.quantity, prix: prix(item.priceCents) })}</b>
              </Ligne>
            )}
            {item.variantLabel && <Ligne nom={t("taille")}>{item.variantLabel}</Ligne>}
            {teinte && (
              <Ligne nom={t("couleur")}>
                <Teinte color={teinte} name={nomDe(teinte)} />
              </Ligne>
            )}
            {commandee && <Creation commandee={commandee} nom={nom} />}
            {ancien && <Dessin ancien={ancien} nom={nom} nomDe={nomDe} />}
            {temps.length > 0 && <Ligne nom={t("temps")}>{temps.join(", ")}</Ligne>}
          </dl>
          {(fichiers.length > 0 || (cocher && techniques.length > 0)) && (
            <div className="flex flex-wrap gap-2">
              {fichiers.map((f) => (
                <a key={f.kind} href={`/api/admin/orders/${commande}/items/${item.id}/${f.kind}`} download aria-describedby={nameId} className={cn(boutonBord, "h-auto min-h-11.5 min-w-0 px-4.5 py-1.5 whitespace-normal")}>
                  <Download className="size-5" strokeWidth={2.4} aria-hidden />
                  <span className="min-w-0 wrap-anywhere">{libelle(f)}</span>
                </a>
              ))}
              {cocher && techniques.length > 0 && <Fait id={item.id} fait={item.madeAt !== null} prete={prete} objet={item.name} nom={nom} />}
            </div>
          )}
          {commandee && <Atelier item={item} commandee={commandee} />}
          {ancien && isPrinted(ancien.design) && <AtelierAncien ancien={ancien} />}
        </div>
      </div>
    </li>
  );
}

const Ecrit = ({ texte, suite, couleur, nomCouleur }: { texte: string; suite: string; couleur: string; nomCouleur: string }) => (
  <span className="block">
    «&nbsp;
    <span data-print-text className="whitespace-pre-wrap">
      {texte}
    </span>
    &nbsp;», {suite} <Teinte color={couleur} name={nomCouleur} className="ml-1 text-[0.9375rem]" />
  </span>
);

/** Nom d'un design « univers », puis ses mots exacts, un par ligne, le prénom en japonais compris. */
function MotsDuDesign({ calque, nom, japonais }: { calque: CalqueUnivers; nom: string; japonais: (mot: string) => string }) {
  const { textes, derives } = motsPeints(calque.design, calque.textes);
  return (
    <span className="block">
      <span className="font-bold">{nom}</span>
      {textes.filter(Boolean).map((texte, i) => (
        <span key={i} className="block">
          «&nbsp;
          <span data-print-text className="whitespace-pre-wrap">
            {texte}
          </span>
          &nbsp;»
        </span>
      ))}
      {derives.filter(Boolean).map((mot) => (
        <span key={mot} className="block">
          {japonais(mot)}
        </span>
      ))}
    </span>
  );
}

/** Ce que porte une création de L'établi, en bref ; tout le reste est dans « Détails pour l'atelier ». */
async function Creation({ commandee: { creation, surface, fil }, nom }: { commandee: CreationCommandee; nom: string }) {
  const [t, tc, tm, locale, face, tressage, forme, dessin, police, univers] = await Promise.all([
    getTranslations("admin.order.article"),
    getTranslations("admin.order.creation"),
    getTranslations("admin.make"),
    getLocale(),
    getTranslations("customizer.sides"),
    getTranslations("creation.resume.tressage"),
    getTranslations("creation.formes"),
    getTranslations("creation.dessins"),
    getTranslations("etabli.polices"),
    getTranslations("creation.resume.univers"),
  ]);
  const faces = FACES.filter((f) => creation[f].calques.length > 0);
  const calques = faces.flatMap((f) => creation[f].calques.map((c) => ({ c, f })));
  // La face n'est dite que s'il y en a deux.
  const situer = (texte: string, f: Face) => (faces.length > 1 ? t("face", { texte, face: face(SIDE[f]).toLocaleLowerCase(locale) }) : texte);
  const textes = calques.flatMap(({ c, f }) => (c.type === "texte" ? [{ c, f }] : []));
  const designs = calques.flatMap(({ c, f }) => (c.type === "univers" ? [{ c, f }] : []));
  const motifs = calques.flatMap(({ c, f }) => (c.type === "forme" ? [situer(forme(c.forme), f)] : c.type === "dessin" ? [situer(dessin(c.dessin), f)] : []));
  const photos = calques.flatMap(({ c, f }) => (c.type === "photo" ? [situer(tc(c.decoupe === "libre" ? "photoEntiere" : "photoDecoupee", { forme: c.decoupe === "libre" ? "" : forme(c.decoupe).toLocaleLowerCase(locale) }), f)] : []));
  const cm = (mm: number) => mmToCm(Math.round(mm), locale);
  const taille = surface && tm("surface", { largeur: cm(surface.widthMm), hauteur: cm(surface.heightMm) });
  const technique = (f: Face) => {
    const couleurs = fil[f]?.couleurs;
    return [tc(`techniques.${techniqueDe(creation[f]) ?? "impression"}`), taille, couleurs && t("fil", { n: couleurs })].filter(Boolean).join(", ");
  };
  return (
    <>
      {textes.length > 0 && (
        <Ligne nom={t("ecrit")}>
          {textes.map(({ c, f }, i) => (
            <Ecrit key={i} texte={c.texte} suite={situer(police(c.police), f)} couleur={c.couleur} nomCouleur={c.couleur.toUpperCase()} />
          ))}
        </Ligne>
      )}
      {designs.length > 0 && (
        <Ligne nom={tc("design")}>
          {designs.map(({ c, f }, i) => (
            <MotsDuDesign key={i} calque={c} nom={situer(univers(c.design), f)} japonais={(mot) => tc("japonais", { mot })} />
          ))}
        </Ligne>
      )}
      {motifs.length > 0 && <Ligne nom={t("dessins")}>{motifs.join(", ")}</Ligne>}
      {photos.length > 0 && (
        <Ligne nom={t("photo")}>
          {t("envoyee", { n: photos.length, nom })}, {photos.join(", ")}
        </Ligne>
      )}
      {creation.tressage && (
        <Ligne nom={t("tressage")}>
          <span className="block first-letter:uppercase">{tressage(creation.tressage)}</span>
        </Ligne>
      )}
      {faces.length > 0 ? (
        <Ligne nom={t("technique")}>
          {faces.map((f) => (
            <span key={f} className="block">
              {situer(technique(f), f)}
            </span>
          ))}
        </Ligne>
      ) : (
        taille && <Ligne nom={tc("surface")}>{taille}</Ligne>
      )}
    </>
  );
}

/** Tout ce qu'il faut pour refaire l'objet à l'identique : tailles réelles, polices, codes de couleur, contours, fil. */
async function Atelier({ item, commandee: { creation, surface, fil } }: { item: ArticleCommande; commandee: CreationCommandee }) {
  const [t, ta, locale, face, forme, dessin, police, univers] = await Promise.all([getTranslations("admin.order.creation"), getTranslations("admin.order.article"), getLocale(), getTranslations("customizer.sides"), getTranslations("creation.formes"), getTranslations("creation.dessins"), getTranslations("etabli.polices"), getTranslations("creation.resume.univers")]);
  const cm = (mm: number) => mmToCm(Math.round(mm), locale);
  const hex = (c: string) => <Teinte color={c} name={c.toUpperCase()} />;
  // `taille` d'une forme, d'un dessin ou d'une photo : sa largeur, en part de la surface.
  const large = (calque: Calque) => surface && <span className="tabular-nums">{t("large", { largeur: cm((surface.widthMm * calque.taille) / 100) })}</span>;
  const contour = (c?: string) =>
    c && (
      <span className="inline-flex items-baseline gap-1.5">
        {t("contour")} {hex(c)}
      </span>
    );
  const rangee = "flex flex-wrap items-baseline gap-x-3 gap-y-0.5";
  const faces = FACES.filter((f) => creation[f].calques.length > 0);
  // Même numéro que sur le bouton de téléchargement : les photos se comptent d'une face à l'autre.
  const rangs = new Map(faces.flatMap((f) => creation[f].calques.filter((c) => c.type === "photo")).map((c, i) => [c as Calque, i + 1]));
  return (
    <Details titre={ta("details")}>
      <dl className={LISTE}>
        <Ligne nom={t("surface")}>{surface ? t("surfaceTaille", { largeur: cm(surface.widthMm), hauteur: cm(surface.heightMm) }) : t("surfaceInconnue")}</Ligne>
      </dl>
      {faces.length === 0 && <p>{t("sansFichier")}</p>}
      {faces.map((f) => {
        const { calques } = creation[f];
        const motifs = calques.flatMap((c) => (c.type === "forme" || c.type === "dessin" ? [c] : []));
        const photos = calques.flatMap((c) => (c.type === "photo" ? [c] : []));
        const mesure = fil[f];
        const id = `face-${item.id}-${f}`;
        return (
          <section key={f} data-face={f} aria-labelledby={id}>
            <h3 id={id} className="mb-1.5 font-bold">
              {face(SIDE[f])}
            </h3>
            <dl className={LISTE}>
              <Ligne nom={t("technique")}>{t(`techniques.${techniqueDe(creation[f]) ?? "impression"}`)}</Ligne>
              {mesure && <Ligne nom={t("fil")}>{t("filDetail", mesure)}</Ligne>}
              {calques.map((c, i) =>
                c.type !== "texte" ? null : (
                  <Ligne key={i} nom={t("texte")}>
                    <span className="block whitespace-pre-wrap">{c.texte}</span>
                    <span className={rangee}>
                      <span>{`${police(c.police)} (${POLICES[c.police].famille})`}</span>
                      {hex(c.couleur)}
                      {contour(c.contour)}
                    </span>
                  </Ligne>
                ),
              )}
              {calques.map((c, i) =>
                c.type !== "univers" ? null : (
                  <Ligne key={i} nom={t("design")}>
                    <MotsDuDesign calque={c} nom={univers(c.design)} japonais={(mot) => t("japonais", { mot })} />
                    {large(c)}
                  </Ligne>
                ),
              )}
              {motifs.length > 0 && (
                <Ligne nom={t("formes")}>
                  {motifs.map((c, i) => (
                    <span key={i} className={rangee}>
                      <span>{c.type === "forme" ? forme(c.forme) : dessin(c.dessin)}</span>
                      {c.couleur ? hex(c.couleur) : <span>{t("sesCouleurs")}</span>}
                      {c.type === "forme" && contour(c.contour)}
                      {large(c)}
                    </span>
                  ))}
                </Ligne>
              )}
              {photos.length > 0 && (
                <Ligne nom={t("photos")}>
                  {photos.map((c) => {
                    const n = rangs.get(c) ?? 1;
                    return (
                      <span key={n} className={rangee}>
                        <span>{c.decoupe === "libre" ? t("photoLibre", { n }) : t("photoForme", { n, forme: forme(c.decoupe) })}</span>
                        {contour(c.contour)}
                        {large(c)}
                      </span>
                    );
                  })}
                </Ligne>
              )}
            </dl>
          </section>
        );
      })}
    </Details>
  );
}

const Details = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <details className="mt-2">
    <summary className={lienTexte}>{titre}</summary>
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-5 border-l-2 border-foreground pl-4.5">{children}</div>
  </details>
);

/** Dessin de l'ancien outil : les commandes passées restent lisibles. */
async function Dessin({ ancien: { template, design }, nom, nomDe }: { ancien: StoredOrderDesign; nom: string; nomDe: (c: string) => string }) {
  const [t, to, tc, tm, locale, fontName, face] = await Promise.all([getTranslations("admin.order.article"), getTranslations("admin.order.custom"), getTranslations("admin.order.creation"), getTranslations("admin.make"), getLocale(), getTranslations("customizer.fonts"), getTranslations("customizer.sides")]);
  if (!isPrinted(design)) return <Ligne nom={t("technique")}>{to("colorOnly")}</Ligne>;
  const [front, back] = [sideHasContent(design.front), sideHasContent(design.back)];
  const textes = (["front", "back"] as const).flatMap((side) => design[side].texts.map((tx) => ({ side, tx })));
  const police = (f: (typeof textes)[number]["tx"]["font"]) => (f === "enseigne" || f === "ronde" || f === "classique" || f === "manuscrite" ? fontName(f) : fontLabel(f));
  const images = countImages(design);
  const { width, height } = PRINT_ZONES[template];
  const surface = tm("surface", { largeur: mmToCm(width, locale), hauteur: mmToCm(height, locale) });
  return (
    <>
      {textes.length > 0 && (
        <Ligne nom={t("ecrit")}>
          {textes.map(({ side, tx }) => (
            <span key={`${side}-${tx.id}`} className="block">
              <Ecrit texte={tx.text} suite={front && back ? t("face", { texte: police(tx.font), face: face(side).toLocaleLowerCase(locale) }) : police(tx.font)} couleur={tx.color} nomCouleur={nomDe(tx.color)} />
              {tx.strokeColor && (
                <span className="inline-flex items-baseline gap-1.5 text-[0.9375rem]">
                  {to("stroke")} <Teinte color={tx.strokeColor} name={nomDe(tx.strokeColor)} />
                </span>
              )}
            </span>
          ))}
        </Ligne>
      )}
      {images > 0 && <Ligne nom={t("photo")}>{t("envoyee", { n: images, nom })}</Ligne>}
      <Ligne nom={t("technique")}>{t("face", { texte: `${tc("techniques.impression")}, ${surface}`, face: face(front && back ? "both" : back ? "back" : "front").toLocaleLowerCase(locale) })}</Ligne>
    </>
  );
}

async function AtelierAncien({ ancien: { template } }: { ancien: StoredOrderDesign }) {
  const [t, to] = await Promise.all([getTranslations("admin.order.article"), getTranslations("admin.order.custom")]);
  return (
    <Details titre={t("details")}>
      <dl className={LISTE}>
        <Ligne nom={to("zone")}>{to("zoneSize", PRINT_ZONES[template])}</Ligne>
        <Ligne nom={to("file")}>{to("fileSize", printPixels(template))}</Ligne>
      </dl>
    </Details>
  );
}
