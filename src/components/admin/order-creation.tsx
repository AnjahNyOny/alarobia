import Image from "next/image";
import { Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { FACES, type CreationClient, type Face } from "@/lib/creations/format";
import { POLICES } from "@/lib/creations/polices";
import { isColor, resolveColor } from "@/lib/customization";
import type { CreationCommandee } from "@/lib/etabli/commande";
import { techniqueDe } from "@/lib/etabli/resume";
import { listItemFiles, type ItemFile } from "@/lib/order-files";
import { mmToCm } from "@/lib/print-areas";

/** Pastille de couleur suivie de son nom ou code hexadécimal. */
export function Swatch({ color, name }: { color: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-foreground/25" style={{ background: resolveColor(color) }} />
      {name}
    </span>
  );
}

const SIDE = { devant: "front", dos: "back" } as const satisfies Record<Face, string>;
type Calque = CreationClient[Face]["calques"][number];
type Item = { id: string; imageUrl: string | null; printUrl: string | null; variantLabel: string | null; customization: string | null };

/** Création de L'établi dans une commande : tout ce qu'il faut pour la fabriquer, face par face, et ses fichiers. */
export async function OrderCreation({ item, commandee, heading, download }: { item: Item; commandee: CreationCommandee; heading: React.ReactNode; download: (kind: ItemFile) => string }) {
  const [t, tc, locale, to, colorName, sideName, tr, forme, dessin] = await Promise.all([
    getTranslations("admin.order.creation"),
    getTranslations("admin.customization"),
    getLocale(),
    getTranslations("admin.order.custom"),
    getTranslations("customizer.colors"),
    getTranslations("customizer.sides"),
    getTranslations("creation.resume.tressage"),
    getTranslations("creation.formes"),
    getTranslations("creation.dessins"),
  ]);
  const { creation, surface, fil, template, previewBack } = commandee;
  const files = listItemFiles(item);
  const nameId = `article-${item.id}`;
  const faces = FACES.filter((f) => creation[f].calques.length > 0);
  const cm = (mm: number) => mmToCm(Math.round(mm), locale);
  const hex = (couleur: string) => <Swatch color={couleur} name={couleur.toUpperCase()} />;
  // `taille` d'une forme, d'un dessin ou d'une photo : sa largeur, en part de la surface.
  const large = (calque: Calque) => surface && <span className="text-xs text-muted-foreground tabular-nums">{t("large", { largeur: cm((surface.widthMm * calque.taille) / 100) })}</span>;
  const preview = (src: string, face: Face) => (
    <div className="relative aspect-square w-full max-w-64 overflow-hidden rounded-md border bg-muted">
      <Image src={src} alt={to("preview", { template: tc(`templates.${template}`), side: sideName(SIDE[face]) })} fill sizes="(min-width: 640px) 208px, 256px" className="object-contain" />
    </div>
  );
  const label = (f: (typeof files)[number]) => {
    if (f.kind === "print") return to("downloadPrint");
    if (f.kind === "print-front" || f.kind === "print-back") return to("downloadPrintSide", { side: sideName(f.kind === "print-front" ? "front" : "back") });
    return f.kind === "image" ? to("downloadImage") : to("downloadImageN", { n: f.index ?? 1, side: sideName(f.side ?? "front") });
  };

  let rang = 0;
  const contenu = (face: Face) => {
    const { calques } = creation[face];
    const motifs = calques.filter((c) => c.type === "forme" || c.type === "dessin");
    const photos = calques.filter((c) => c.type === "photo");
    const mesure = fil[face];
    return (
      <section key={face} data-face={face} aria-labelledby={`${nameId}-${face}`} className="border-t pt-3">
        <h3 id={`${nameId}-${face}`} className="mb-1.5 text-sm font-medium">{sideName(SIDE[face])}</h3>
        <dl className={LIST}>
          <dt>{t("technique")}</dt>
          <dd>{t(`techniques.${techniqueDe(creation[face]) ?? "impression"}`)}</dd>
          {mesure && (
            <>
              <dt>{t("fil")}</dt>
              <dd className="tabular-nums">{t("filDetail", mesure)}</dd>
            </>
          )}
          {calques.map((c, i) =>
            c.type !== "texte" ? null : (
              <div key={i} className="contents">
                <dt>{t("texte")}</dt>
                <dd className="grid gap-1">
                  <span data-print-text className="w-fit rounded-sm bg-muted px-1.5 py-0.5 text-[0.9375rem] font-medium whitespace-pre-wrap [overflow-wrap:anywhere]">{c.texte}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{`${POLICES[c.police].nom} (${POLICES[c.police].famille})`}</span>
                    {hex(c.couleur)}
                    {c.contour && <span className="inline-flex items-center gap-1.5">{t("contour")} {hex(c.contour)}</span>}
                  </span>
                </dd>
              </div>
            ),
          )}
          {motifs.length > 0 && (
            <>
              <dt>{t("formes")}</dt>
              <dd>
                <ul className="grid gap-1">
                  {motifs.map((c, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      {c.type === "forme" ? forme(c.forme) : dessin(c.dessin)}
                      {c.couleur ? hex(c.couleur) : <span className="text-muted-foreground">{t("sesCouleurs")}</span>}
                      {large(c)}
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
          {photos.length > 0 && (
            <>
              <dt>{t("photos")}</dt>
              <dd>
                <ul className="grid gap-1">
                  {photos.map((c) => {
                    // Même numéro que sur le bouton de téléchargement.
                    const n = ++rang;
                    return (
                      <li key={n} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        {c.decoupe === "libre" ? t("photoLibre", { n }) : t("photoForme", { n, forme: forme(c.decoupe) })}
                        {c.contour && <span className="inline-flex items-center gap-1.5 text-muted-foreground">{t("contour")} {hex(c.contour)}</span>}
                        {large(c)}
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </>
          )}
        </dl>
      </section>
    );
  };

  return (
    <li data-item={item.id} data-customized className="grid gap-4 px-5 py-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
      <div className="grid gap-2 self-start">
        {item.imageUrl && preview(item.imageUrl, faces[0] ?? "devant")}
        {previewBack && preview(`/uploads/${previewBack}`, "dos")}
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <div id={nameId}>{heading}</div>
        <dl className={LIST}>
          <dt>{to("template")}</dt>
          <dd>{tc(`templates.${template}`)}</dd>
          <dt>{to("objectColor")}</dt>
          <dd><Swatch color={creation.couleur} name={isColor(creation.couleur) ? colorName(creation.couleur) : creation.couleur} /></dd>
          {item.variantLabel && (
            <>
              <dt>{to("size")}</dt>
              <dd className="font-medium">{item.variantLabel}</dd>
            </>
          )}
          {creation.tressage && (
            <>
              <dt>{t("tressage")}</dt>
              <dd className="first-letter:uppercase">{tr(creation.tressage)}</dd>
            </>
          )}
          <dt>{t("surface")}</dt>
          <dd className="tabular-nums">{surface ? t("surfaceTaille", { largeur: cm(surface.widthMm), hauteur: cm(surface.heightMm) }) : t("surfaceInconnue")}</dd>
        </dl>
        {faces.map(contenu)}
        {files.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {files.map((f) => (
              <a key={f.kind} href={download(f.kind)} download aria-describedby={nameId} className={buttonVariants({ variant: "outline", size: "md" })}>
                <Download aria-hidden />
                {label(f)}
              </a>
            ))}
          </div>
        ) : (
          faces.length === 0 && <p className="text-sm text-muted-foreground">{t("sansFichier")}</p>
        )}
      </div>
    </li>
  );
}

const LIST = "grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)] *:min-w-0 [&_dd]:mb-1 sm:[&_dd]:mb-0 [&_dt]:text-muted-foreground";
