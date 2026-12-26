import type { Locale } from "@/i18n/routing";

/**
 * Gabarit commun des e-mails (PLAN.md 7.11) : une version HTML et une version texte équivalente.
 *
 * Le HTML vise les messageries telles qu'elles sont, Gmail en tête, sur ordinateur comme sur téléphone : mise en page
 * par tableaux, styles écrits sur chaque élément (Gmail retire une partie des feuilles de style), largeur de 560 px au
 * plus et fluide en dessous. Rien n'est chargé de l'extérieur : pas d'image (bloquées par défaut chez beaucoup de
 * lecteurs, et le message doit rester lisible sans), pas de police distante (pile du système), pas de feuille de style.
 * Le logo est redessiné en texte : « ar » sur un carré jaune et le nom, dans un bandeau lilas.
 *
 * Tout ce qui est passé ici est du texte, traduit par l'appelant : il est échappé dans la version HTML et laissé intact
 * dans la version texte. Seul le nom de la boutique est écrit ici, commun aux trois langues.
 */

/** Couleurs de src/app/globals.css (`:root`) : un e-mail ne lit pas les variables CSS du site. */
const COLOR = {
  ink: "#111111", // --foreground, --primary
  muted: "#5c5c5c", // --muted-foreground
  border: "#e2e2e2", // --border
  lilas: "#b9a8f6", // --lilas, texte noir dessus
  jaune: "#ffc933", // --jaune, texte noir dessus
  onDark: "#ffffff", // --primary-foreground
  page: "#ffffff", // --background
};

/** Pile du système. Guillemets simples : la valeur est écrite dans des attributs `style="…"`. */
const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;

export const SHOP_NAME = "Alarobia";

export type MailContent = {
  title: string;
  /** Un paragraphe par élément ; un retour à la ligne y est gardé (adresse, liste courte). */
  paragraphs: string[];
  button?: { label: string; url: string };
  /** Texte libre en bas du message, sous un filet (pourquoi on reçoit ce message, désinscription…). */
  footer?: string;
  /** Lien sous le pied (« Se désinscrire »), discret, à la différence du bouton. */
  footerLink?: { label: string; url: string };
  /**
   * Adresses http(s) écrites dans les paragraphes rendues cliquables (lettre d'information : texte du vendeur). Faux par
   * défaut : les e-mails de commande citent le texte d'un client (note, adresse), qui ne doit jamais devenir un lien.
   */
  links?: boolean;
};

/** Échappe les cinq caractères qui ont un sens en HTML, dans le texte comme dans la valeur d'un attribut. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Texte échappé, retours à la ligne rendus par `<br>`. */
const lines = (s: string) => escapeHtml(s).replace(/\r?\n/g, "<br>");

/**
 * Adresse écrite en clair : `http://` ou `https://` seulement (jamais `javascript:`, `data:` ni une adresse sans protocole),
 * jusqu'au premier blanc, chevron ou guillemet. La recherche se fait sur le texte brut ; chaque morceau est échappé ensuite.
 */
const URL_IN_TEXT = /https?:\/\/[^\s<>"]+/gi;

/**
 * Ponctuation qui termine la phrase plutôt que l'adresse : « voir https://exemple.mg. » La parenthèse fermante n'est
 * retirée que si l'adresse n'en ouvre pas autant (https://fr.wikipedia.org/wiki/Raphia_(fibre) la garde).
 */
function trimUrl(url: string): string {
  let end = url.length;
  for (;;) {
    const last = url[end - 1];
    if (".,;:!?".includes(last)) end--;
    else if (last === ")" && (url.slice(0, end).match(/\(/g)?.length ?? 0) < (url.slice(0, end).match(/\)/g)?.length ?? 0)) end--;
    else return url.slice(0, end);
  }
}

/** Texte découpé autour de ses adresses http(s), dans l'ordre. L'aperçu du back-office montre les mêmes liens que l'e-mail. */
export function morceaux(s: string): { texte: string; lien?: true }[] {
  const out: { texte: string; lien?: true }[] = [];
  let from = 0;
  for (const match of s.matchAll(URL_IN_TEXT)) {
    const url = trimUrl(match[0]);
    if (!/^https?:\/\/./i.test(url)) continue;
    if (match.index > from) out.push({ texte: s.slice(from, match.index) });
    out.push({ texte: url, lien: true });
    from = match.index + url.length;
  }
  if (from < s.length) out.push({ texte: s.slice(from) });
  return out;
}

/** Comme `lines`, avec les adresses http(s) en liens. Le texte autour et l'adresse sont échappés chacun. */
const linkedLines = (s: string, style: string) =>
  morceaux(s)
    .map(({ texte, lien }) => (lien ? `<a href="${escapeHtml(texte)}" style="${style}">${escapeHtml(texte)}</a>` : lines(texte)))
    .join("");

export function renderMail(locale: Locale, content: MailContent): { html: string; text: string } {
  return { html: html(locale, content), text: text(content) };
}

function text({ title, paragraphs, button, footer, footerLink }: MailContent) {
  const blocks = [title, ...paragraphs];
  if (button) blocks.push(`${button.label}\n${button.url}`);
  blocks.push(`--\n${SHOP_NAME}${footer ? `\n${footer}` : ""}${footerLink ? `\n${footerLink.label}\n${footerLink.url}` : ""}`);
  return `${blocks.join("\n\n")}\n`;
}

function html(locale: Locale, { title, paragraphs, button, footer, footerLink, links }: MailContent) {
  const cell = (style: string, content: string) => `<tr><td style="${style}">${content}</td></tr>`;
  const side = "padding-left:28px;padding-right:28px;";

  const wordmark = `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="background-color:${COLOR.jaune};color:${COLOR.ink};font-family:${FONT};font-size:15px;font-weight:700;line-height:1;padding:6px 8px 8px 8px;border-radius:6px;">ar</td>
<td style="padding-left:8px;font-family:${FONT};font-size:21px;font-weight:700;line-height:1;color:${COLOR.ink};letter-spacing:-0.01em;">${escapeHtml(SHOP_NAME.toLowerCase())}</td>
</tr></table>`;

  // Noir souligné, comme les liens du site.
  const link = `color:${COLOR.ink};text-decoration:underline;word-break:break-all;`;
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px 0;font-family:${FONT};font-size:16px;line-height:1.55;color:${COLOR.ink};">${links ? linkedLines(p, link) : lines(p)}</p>`).join("\n");

  const action = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 8px 0;"><tr>
<td style="background-color:${COLOR.ink};border-radius:24px;"><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:16px;font-weight:600;line-height:1.2;color:${COLOR.onDark};text-decoration:none;border-radius:24px;">${escapeHtml(button.label)}</a></td>
</tr></table>`
    : "";

  const footLink = footerLink ? `<a href="${escapeHtml(footerLink.url)}" style="color:${COLOR.muted};text-decoration:underline;">${escapeHtml(footerLink.label)}</a>` : "";
  const footContent = [footer && lines(footer), footLink].filter(Boolean).join("<br>");
  const foot = footContent ? cell(`${side}padding-top:20px;padding-bottom:24px;border-top:1px solid ${COLOR.border};font-family:${FONT};font-size:13px;line-height:1.5;color:${COLOR.muted};`, footContent) : "";

  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${COLOR.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOR.page};"><tr><td align="center" style="padding:16px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:${COLOR.page};border:1px solid ${COLOR.border};border-radius:6px;text-align:left;">
${cell(`${side}padding-top:18px;padding-bottom:18px;background-color:${COLOR.lilas};border-radius:5px 5px 0 0;`, wordmark)}
${cell(`${side}padding-top:24px;`, `<h1 style="margin:0;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:700;color:${COLOR.ink};">${escapeHtml(title)}</h1>`)}
${cell(`${side}padding-top:16px;padding-bottom:${footContent ? 8 : 24}px;`, `${body}${action}`)}
${foot}
</table>
</td></tr></table>
</body>
</html>
`;
}
