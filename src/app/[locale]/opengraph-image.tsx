import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { defaultLocale, isLocale } from "@/i18n/routing";
import { getSettings } from "@/lib/settings";

/**
 * Image de partage (Facebook, WhatsApp, X) des pages qui n'ont pas de photo propre.
 * La fiche produit la remplace par sa première photo.
 *
 * Police : Archivo (SIL Open Font License 1.1, assets/fonts/OFL.txt), versionnée dans le dépôt pour que l'image
 * ne dépende pas d'internet. satori ne lit ni le woff2 ni les polices variables : une instance fixe a été tirée de
 * « Archivo[wdth,wght].ttf » (google/fonts) avec fontTools, graisse 800 et largeur 68, réduite aux alphabets latins
 * (U+0020-017F et ponctuation).
 */

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Le nom de la boutique se règle dans le back-office : l'image le relit à chaque demande.
export const dynamic = "force-dynamic";

const INK = "#111111"; // --foreground
const ORANGE = "#ff5a36"; // --orange

/** Le logo noir du site (public/logo), en adresse « data: » : satori ne lit pas les adresses relatives. */
const logo = readFile(join(process.cwd(), "public/logo/alarobia-noir.svg")).then((svg) => `data:image/svg+xml;base64,${svg.toString("base64")}`);

const font = readFile(join(process.cwd(), "assets/fonts/Archivo-ExtraBold-Narrow.ttf"));

async function texts(raw: string) {
  const locale = isLocale(raw) ? raw : defaultLocale;
  const [{ storeName }, t] = await Promise.all([getSettings(), getTranslations({ locale, namespace: "meta" })]);
  return { storeName, tagline: t("title") };
}

export async function generateImageMetadata({ params }: { params: { locale: string } }) {
  const { storeName, tagline } = await texts(params.locale);
  return [{ id: "partage", size, contentType, alt: `${storeName} — ${tagline}` }];
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const [{ locale }, display, mark] = await Promise.all([params, font, logo]);
  const { storeName, tagline } = await texts(locale);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px 60px", background: ORANGE, color: INK }}>
        <img src={mark} alt={storeName} width={594} height={170} />
        {/* Espace insécable après un mot d'une ou deux lettres : « à » ne reste pas seul en bout de ligne. */}
        <div style={{ fontFamily: "Archivo Display", fontSize: 112, lineHeight: 0.95, letterSpacing: "-0.03em" }}>{tagline.replace(/(^|\s)(\S{1,2}) /gu, "$1$2\u00a0")}</div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Archivo Display", data: display, weight: 800, style: "normal" },
      ],
      // Les robots des réseaux sociaux la redemandent souvent : une journée de cache suffit.
      headers: { "Cache-Control": "public, max-age=86400" },
    }
  );
}
