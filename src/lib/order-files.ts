/**
 * Fichiers d'un article personnalisé, téléchargés par le vendeur depuis le back-office
 * (`src/app/api/admin/orders/[id]/items/[itemId]/[file]/route.ts`). Fonctions pures : le nom
 * du fichier vient toujours de la base, contrôlé ici ; rien de la requête n'atteint le disque.
 */

import { CUSTOM_FILE, designImages, readOrderDesign, type Side } from "./customization";
import { lireCreationCommandee, photosDe } from "./etabli/commande";

export const ITEM_FILES = ["print", "print-front", "print-back", "image"] as const;
export type ItemFile = (typeof ITEM_FILES)[number] | `image-${number}`;

export function isItemFile(value: string): value is ItemFile {
  return (ITEM_FILES as readonly string[]).includes(value) || /^image-\d+$/.test(value);
}

type OrderFiles = { printFront: string | null; printBack: string | null; side: Side; images: { side: Side; file: string }[] };

/** Fichiers cités par la copie figée d'un article, dans l'ancien format comme dans celui de L'établi. */
function filesOf(customization: string | null): OrderFiles | null {
  const commandee = lireCreationCommandee(customization);
  if (commandee) {
    const { creation, printFront, printBack } = commandee;
    const images = photosDe(creation).map(({ face, fichier }) => ({ side: face === "dos" ? ("back" as const) : ("front" as const), file: fichier }));
    return { printFront, printBack, side: creation.devant.calques.length > 0 ? "front" : "back", images };
  }
  const parsed = readOrderDesign(customization);
  return parsed && { printFront: parsed.printFront, printBack: parsed.printBack, side: parsed.design.side, images: designImages(parsed.design) };
}

/** Nom du fichier à servir pour cet article, ou null s'il n'en a pas ou si le nom en base n'est pas valide. */
export function itemFile(item: { printUrl: string | null; customization: string | null }, kind: ItemFile): string | null {
  const fromPrintUrl = item.printUrl?.match(/^\/uploads\/([^/]+)$/)?.[1] ?? null;
  const parsed = filesOf(item.customization);

  let name: string | null = null;
  if (kind === "print") {
    name = fromPrintUrl ?? parsed?.printFront ?? parsed?.printBack ?? null;
  } else if (kind === "print-front") {
    name = parsed?.printFront ?? (parsed && !parsed.printBack && parsed.side === "front" ? fromPrintUrl : null);
  } else if (kind === "print-back") {
    name = parsed?.printBack ?? (parsed && !parsed.printFront && parsed.side === "back" ? fromPrintUrl : null);
  } else if (kind === "image") {
    name = parsed?.images[0]?.file ?? null;
  } else {
    const idx = Number(kind.slice("image-".length));
    const list = parsed?.images ?? [];
    name = Number.isInteger(idx) && idx >= 0 && idx < list.length ? list[idx].file : null;
  }

  return name && CUSTOM_FILE.test(name) ? name : null;
}

/** Liste de tous les fichiers téléchargeables pour cet article (impressions par face + toutes les images). */
export function listItemFiles(item: { printUrl: string | null; customization: string | null }): { kind: ItemFile; side?: "front" | "back"; index?: number }[] {
  const parsed = filesOf(item.customization);
  const out: { kind: ItemFile; side?: "front" | "back"; index?: number }[] = [];

  if (parsed?.printFront && parsed?.printBack) {
    out.push({ kind: "print-front", side: "front" });
    out.push({ kind: "print-back", side: "back" });
  } else if (itemFile(item, "print")) {
    out.push({ kind: "print" });
  }

  const imgs = parsed?.images ?? [];
  if (imgs.length === 1) {
    if (itemFile(item, "image")) out.push({ kind: "image", side: imgs[0].side, index: 1 });
  } else {
    imgs.forEach((img, idx) => {
      const kind: ItemFile = `image-${idx}`;
      if (itemFile(item, kind)) out.push({ kind, side: img.side, index: idx + 1 });
    });
  }
  return out;
}

function suffixOf(kind: ItemFile): string {
  if (kind === "print") return "impression";
  if (kind === "print-front") return "impression-devant";
  if (kind === "print-back") return "impression-arriere";
  if (kind === "image") return "image";
  const idx = Number(kind.slice("image-".length)) + 1;
  return `image-${idx}`;
}

/**
 * Nom proposé au téléchargement : « AL-2611-0042-1-impression.png ». Seuls lettres, chiffres, tirets
 * et le point de l'extension y figurent : il part tel quel dans l'en-tête Content-Disposition.
 */
export function downloadName(orderNumber: string, position: number, kind: ItemFile, extension: string) {
  const number =
    orderNumber
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "commande";
  const rank = Math.max(1, Math.trunc(position) || 1);
  const ext = extension.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  return `${number}-${rank}-${suffixOf(kind)}.${ext}`;
}
