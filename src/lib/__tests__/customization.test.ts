import { describe, expect, it } from "vitest";
import {
  cleanText,
  COLORS,
  contrast,
  customizedUnitPrice,
  customizerOptions,
  defaultDesign,
  describeDesign,
  inkFor,
  isPrinted,
  parseCustomSettings,
  parseDesign,
  readOrderDesign,
  sameDesign,
  textLength,
  type CustomizerOptions,
} from "../customization";

const mug: CustomizerOptions = { template: "mug", colors: ["blanc", "laterite", "indigo"], textMax: 20, allowImage: true, surchargeCents: 300_000 };
const image = "perso-0b9f6c1e-7a52-4c1d-9e0f-3a1b2c3d4e5f.jpg";

describe("customizerOptions", () => {
  const base = { customTemplate: "mug", customColors: "blanc,laterite", customTextMax: 20, customImage: true, customSurchargeCents: 300_000 };
  it("renvoie null pour un produit sans gabarit ou au gabarit inconnu", () => {
    expect(customizerOptions({ ...base, customTemplate: "" })).toBeNull();
    expect(customizerOptions({ ...base, customTemplate: "voiture" })).toBeNull();
  });
  it("lit le gabarit, les couleurs, le texte, l'image et le supplément", () => {
    expect(customizerOptions(base)).toEqual({ template: "mug", colors: ["blanc", "laterite"], textMax: 20, allowImage: true, surchargeCents: 300_000 });
  });
  it("écarte les couleurs inconnues et les doublons", () => {
    expect(customizerOptions({ ...base, customColors: " laterite , fuchsia,laterite,indigo" })?.colors).toEqual(["laterite", "indigo"]);
  });
  it("propose le blanc quand aucune couleur valide n'est enregistrée", () => {
    expect(customizerOptions({ ...base, customColors: "" })?.colors).toEqual(["blanc"]);
  });
  it("borne la longueur du texte entre 0 et 40", () => {
    expect(customizerOptions({ ...base, customTextMax: -3 })?.textMax).toBe(0);
    expect(customizerOptions({ ...base, customTextMax: 500 })?.textMax).toBe(40);
  });
});

describe("cleanText", () => {
  it("retire les espaces autour et réduit les espaces répétés", () => {
    expect(cleanText("  Anjah   Rakoto ")).toBe("Anjah Rakoto");
  });
  it("remplace les retours à la ligne et les tabulations par une espace", () => {
    expect(cleanText("Anjah\n\tRakoto\r\n2026")).toBe("Anjah Rakoto 2026");
  });
  it("retire les caractères de contrôle invisibles", () => {
    expect(cleanText("Mi\u0000o​ra‮")).toBe("Miora");
  });
  it("rend un texte vide pour une saisie faite uniquement d'espaces", () => {
    expect(cleanText("   \n ")).toBe("");
  });
  it("garde les apostrophes, les accents et les émojis", () => {
    expect(cleanText("L'île d’Aina 🌺")).toBe("L'île d’Aina 🌺");
  });
});

describe("textLength", () => {
  it("compte un émoji composé comme un seul caractère", () => {
    expect(textLength("👨‍👩‍👧")).toBe(1);
    expect(textLength("Aina 🌺")).toBe(6);
  });
  it("compte une lettre accentuée décomposée comme une seule", () => {
    expect(textLength("é")).toBe(1);
  });
});

describe("parseDesign", () => {
  const input = { side: "front" as const, color: "laterite" as const, text: "Anjah", font: "ronde" as const, ink: "blanc" as const, textSize: 60, textX: 50, textY: 40, image: null, imageSize: 50, imageX: 50, imageY: 50 };

  it("accepte un dessin complet et le rend tel quel", () => {
    expect(parseDesign(input, mug)).toEqual({ ok: true, design: input });
    expect(parseDesign({ ...input, side: "back" }, mug)).toEqual({ ok: true, design: { ...input, side: "back" } });
  });
  it("ramène une face inconnue ou absente sur « front »", () => {
    expect(parseDesign({ ...input, side: "dessus" }, mug)).toMatchObject({ ok: true, design: { side: "front" } });
    expect(parseDesign({ ...input, side: undefined }, mug)).toMatchObject({ ok: true, design: { side: "front" } });
  });
  it("refuse une couleur que le produit ne propose pas", () => {
    expect(parseDesign({ ...input, color: "foret" }, mug)).toEqual({ ok: false, error: "color" });
    expect(parseDesign({ ...input, color: undefined }, mug)).toEqual({ ok: false, error: "color" });
  });
  it("refuse un texte de 200 caractères", () => {
    expect(parseDesign({ ...input, text: "a".repeat(200) }, mug)).toEqual({ ok: false, error: "textTooLong" });
  });
  it("accepte un texte à la limite exacte, émojis comptés pour un", () => {
    const text = "🌺".repeat(20);
    const result = parseDesign({ ...input, text }, mug);
    expect(result.ok && result.design.text).toBe(text);
  });
  it("garde les apostrophes telles que saisies", () => {
    const result = parseDesign({ ...input, text: "L'île d’Aina" }, mug);
    expect(result.ok && result.design.text).toBe("L'île d’Aina");
  });
  it("traite un texte fait d'espaces comme une absence de texte", () => {
    const result = parseDesign({ ...input, text: "    " }, mug);
    expect(result.ok && result.design.text).toBe("");
  });
  it("ignore le texte quand le produit n'en accepte pas", () => {
    const result = parseDesign(input, { ...mug, textMax: 0 });
    expect(result.ok && result.design.text).toBe("");
  });
  it("n'accepte comme image qu'un nom de fichier généré par le serveur", () => {
    expect(parseDesign({ ...input, image }, mug)).toMatchObject({ ok: true, design: { image } });
    for (const bad of ["../../etc/passwd", "photo.jpg", "/uploads/" + image, "perso-123.svg", 42])
      expect(parseDesign({ ...input, image: bad }, mug), String(bad)).toEqual({ ok: false, error: "image" });
  });
  it("refuse une image quand le produit n'en accepte pas", () => {
    expect(parseDesign({ ...input, image }, { ...mug, allowImage: false })).toEqual({ ok: false, error: "image" });
  });
  it("ramène les réglages hors bornes entre 0 et 100, et les valeurs illisibles à 50", () => {
    const result = parseDesign({ ...input, textSize: 250, textX: -12, textY: -4, imageSize: "abc", imageX: 33.6, imageY: null }, mug);
    expect(result.ok && result.design).toMatchObject({ textSize: 100, textX: 0, textY: 0, imageSize: 50, imageX: 34, imageY: 50 });
  });
  it("remplace une police inconnue par la police par défaut", () => {
    const result = parseDesign({ ...input, font: "comic" }, mug);
    expect(result.ok && result.design.font).toBe("enseigne");
  });
  it("remplace une encre illisible sur la couleur de l'objet", () => {
    const result = parseDesign({ ...input, color: "blanc", ink: "blanc" }, mug);
    expect(result.ok && result.design.ink).not.toBe("blanc");
  });
  it("refuse ce qui n'est pas un objet", () => {
    expect(parseDesign(null, mug).ok).toBe(false);
    expect(parseDesign("laterite", mug).ok).toBe(false);
  });
});

describe("defaultDesign", () => {
  it("part de la face avant et de la première couleur proposée, sans texte ni image, avec une encre lisible", () => {
    const design = defaultDesign(mug);
    expect(design).toMatchObject({ side: "front", color: "blanc", text: "", image: null, font: "enseigne", textX: 50, textY: 50 });
    expect(contrast(COLORS[design.ink], COLORS[design.color])).toBeGreaterThan(4.5);
    expect(parseDesign(design, mug)).toEqual({ ok: true, design });
  });
});

describe("inkFor", () => {
  it("garde l'encre demandée quand elle se lit sur l'objet", () => {
    expect(inkFor("laterite", "blanc")).toBe("blanc");
  });
  it("choisit une encre claire sur un objet sombre et une encre sombre sur un objet clair", () => {
    expect(inkFor("indigo", "indigo")).toBe("blanc");
    expect(inkFor("blanc", "blanc")).toBe("indigo");
    expect(inkFor("charbon")).toBe("blanc");
  });
});

describe("prix d'un article personnalisé", () => {
  const design = defaultDesign(mug);
  it("n'ajoute aucun supplément sans texte ni image", () => {
    expect(isPrinted(design)).toBe(false);
    expect(customizedUnitPrice(1_200_000, mug, { ...design, color: "laterite" })).toBe(1_200_000);
  });
  it("ajoute le supplément dès qu'il y a un texte ou une image à imprimer", () => {
    expect(customizedUnitPrice(1_200_000, mug, { ...design, text: "Anjah" })).toBe(1_500_000);
    expect(customizedUnitPrice(1_200_000, mug, { ...design, image })).toBe(1_500_000);
  });
});

describe("sameDesign", () => {
  const design = { ...defaultDesign(mug), text: "Anjah" };
  it("reconnaît deux dessins identiques", () => {
    expect(sameDesign(design, { ...design })).toBe(true);
  });
  it("distingue une face, un texte, une couleur ou un réglage différent", () => {
    expect(sameDesign(design, { ...design, side: "back" })).toBe(false);
    expect(sameDesign(design, { ...design, text: "Hery" })).toBe(false);
    expect(sameDesign(design, { ...design, color: "indigo" })).toBe(false);
    expect(sameDesign(design, { ...design, textSize: design.textSize + 1 })).toBe(false);
    expect(sameDesign(design, { ...design, textX: design.textX + 1 })).toBe(false);
  });
  it("ignore les réglages d'un élément absent", () => {
    expect(sameDesign({ ...design, imageSize: 10 }, { ...design, imageSize: 90 })).toBe(true);
    expect(sameDesign({ ...design, text: "", font: "ronde", textX: 10, textY: 5 }, { ...design, text: "", font: "classique", textX: 90, textY: 80 })).toBe(true);
  });
});

describe("describeDesign", () => {
  it("résume ce qui a été choisi, pour le panier et la commande", () => {
    expect(describeDesign({ ...defaultDesign(mug), side: "back", color: "laterite", text: "Anjah", image })).toEqual({ side: "back", color: "laterite", text: "Anjah", hasImage: true });
  });
  it("lit aussi la copie figée d'une ligne de commande (y compris ancienne sans face), et rend null si elle est illisible", () => {
    expect(describeDesign(JSON.stringify({ color: "indigo", text: "", image: null }))).toEqual({ side: "front", color: "indigo", text: "", hasImage: false });
    expect(describeDesign("{pas du json")).toBeNull();
    expect(describeDesign(null)).toBeNull();
  });
});

describe("readOrderDesign", () => {
  // Copie figée telle que l'écrit la commande (`src/actions/checkout.ts`) : gabarit du produit, puis le dessin complet.
  const frozen = { template: "mug", side: "back", color: "laterite", text: "Anjah", font: "manuscrite", ink: "blanc", textSize: 70, textX: 25, textY: 30, image, imageSize: 40, imageX: 20, imageY: 80 };

  it("rend le gabarit et le dessin complet d'une copie valide", () => {
    expect(readOrderDesign(JSON.stringify(frozen))).toEqual({
      template: "mug",
      design: { side: "back", color: "laterite", text: "Anjah", font: "manuscrite", ink: "blanc", textSize: 70, textX: 25, textY: 30, image, imageSize: 40, imageX: 20, imageY: 80 },
    });
  });
  it("complète side et textX par défaut sur une ancienne commande figée", () => {
    const legacy = { template: "tshirt", color: "blanc", text: "Aina", font: "enseigne", ink: "indigo", textSize: 50, textY: 50, image: null, imageSize: 60, imageX: 50, imageY: 50 };
    expect(readOrderDesign(JSON.stringify(legacy))).toEqual({
      template: "tshirt",
      design: { side: "front", color: "blanc", text: "Aina", font: "enseigne", ink: "indigo", textSize: 50, textX: 50, textY: 50, image: null, imageSize: 60, imageX: 50, imageY: 50 },
    });
  });
  it("rend null pour une copie absente, vide ou au JSON cassé", () => {
    expect(readOrderDesign(null)).toBeNull();
    expect(readOrderDesign(undefined)).toBeNull();
    expect(readOrderDesign("")).toBeNull();
    expect(readOrderDesign('{"template":"mug","color":')).toBeNull();
    expect(readOrderDesign("42")).toBeNull();
  });
  it("rend null pour une couleur d'objet inconnue", () => {
    expect(readOrderDesign(JSON.stringify({ ...frozen, color: "fuchsia" }))).toBeNull();
  });
  it("rend null pour un gabarit inconnu ou manquant : sans gabarit, pas de zone imprimable", () => {
    expect(readOrderDesign(JSON.stringify({ ...frozen, template: "voiture" }))).toBeNull();
    expect(readOrderDesign(JSON.stringify({ ...frozen, template: undefined }))).toBeNull();
  });
  it("rend null pour un nom d'image qui n'est pas un fichier généré par le serveur", () => {
    expect(readOrderDesign(JSON.stringify({ ...frozen, image: "../../.env" }))).toBeNull();
  });
  it("lit un t-shirt ou un short enregistré", () => {
    const read = readOrderDesign(JSON.stringify({ template: "short", side: "front", color: "blanc", text: "Tsara", image: null }));
    expect(read).toMatchObject({ template: "short", design: { side: "front", color: "blanc", text: "Tsara", image: null } });
    expect(read && isPrinted(read.design)).toBe(true);
  });
  it("garde un texte plus long que la limite actuelle du produit : la commande a été acceptée ainsi", () => {
    const long = "Joyeux anniversaire à toute la famille Rakoto, de Fianarantsoa";
    expect(readOrderDesign(JSON.stringify({ ...frozen, text: long }))?.design.text).toBe(long);
  });
});

describe("parseCustomSettings", () => {
  const input = { template: "tshirt", colors: ["indigo", "blanc"], textMax: "20", image: true, surcharge: "2 500" };
  const price = 1_000_000;

  it("rend les colonnes prêtes à enregistrer, couleurs dans l'ordre de la palette", () => {
    expect(parseCustomSettings(input, price)).toEqual({
      ok: true,
      data: { customTemplate: "tshirt", customColors: "blanc,indigo", customTextMax: 20, customImage: true, customSurchargeCents: 250_000 },
    });
  });
  it("enregistre le blanc par défaut quand aucune couleur n'est cochée", () => {
    expect(parseCustomSettings({ ...input, colors: [] }, price)).toEqual({
      ok: true,
      data: { customTemplate: "tshirt", customColors: "blanc", customTextMax: 20, customImage: true, customSurchargeCents: 250_000 },
    });
  });
  it("sans gabarit, n'écrit que le gabarit vide et ignore le reste, même invalide", () => {
    expect(parseCustomSettings({ template: "", colors: [], textMax: "abc", image: true, surcharge: "-5" }, price)).toEqual({ ok: true, data: { customTemplate: "" } });
  });
  it("refuse un gabarit inconnu", () => {
    expect(parseCustomSettings({ ...input, template: "voiture" }, price)).toEqual({ ok: false, errors: { customTemplate: "template" } });
  });
  it("refuse une couleur inconnue", () => {
    expect(parseCustomSettings({ ...input, colors: ["blanc", "fuchsia"] }, price)).toEqual({ ok: false, errors: { customColors: "colorUnknown" } });
  });
  it("ne compte qu'une fois une couleur cochée deux fois", () => {
    const result = parseCustomSettings({ ...input, colors: ["blanc", "blanc"] }, price);
    expect(result.ok && "customColors" in result.data && result.data.customColors).toBe("blanc");
  });
  it("accepte une longueur de texte de 0 à 40, entière", () => {
    for (const [textMax, expected] of [["0", 0], ["40", 40], [" 12 ", 12]] as const) {
      const result = parseCustomSettings({ ...input, textMax }, price);
      expect(result.ok && "customTextMax" in result.data && result.data.customTextMax, textMax).toBe(expected);
    }
  });
  it("refuse un produit personnalisable sans texte ni image autorisés", () => {
    expect(parseCustomSettings({ template: "mug", colors: [], textMax: "0", image: false, surcharge: "" }, price)).toEqual({
      ok: false,
      errors: { customTextMax: "nothingAllowed" },
    });
  });
  it("refuse une longueur hors bornes, décimale ou vide", () => {
    for (const textMax of ["-1", "41", "12.5", "", "douze"])
      expect(parseCustomSettings({ ...input, textMax }, price), textMax).toEqual({ ok: false, errors: { customTextMax: "textMax" } });
  });
  it("lit un supplément vide comme 0", () => {
    const result = parseCustomSettings({ ...input, surcharge: "  " }, price);
    expect(result.ok && "customSurchargeCents" in result.data && result.data.customSurchargeCents).toBe(0);
  });
  it("refuse un supplément négatif ou illisible", () => {
    for (const surcharge of ["-100", "deux mille"])
      expect(parseCustomSettings({ ...input, surcharge }, price), surcharge).toEqual({ ok: false, errors: { customSurcharge: "surcharge" } });
  });
  it("refuse un supplément qui porte le prix au-delà du plafond d'une commande", () => {
    expect(parseCustomSettings({ ...input, surcharge: "19 990 000" }, price)).toEqual({ ok: true, data: expect.objectContaining({ customSurchargeCents: 1_999_000_000 }) });
    expect(parseCustomSettings({ ...input, surcharge: "19 990 001" }, price)).toEqual({ ok: false, errors: { customSurcharge: "surchargeTooHigh" } });
  });
  it("rend toutes les erreurs à la fois", () => {
    expect(parseCustomSettings({ template: "short", colors: [], textMax: "99", image: false, surcharge: "-1" }, price)).toEqual({
      ok: false,
      errors: { customTextMax: "textMax", customSurcharge: "surcharge" },
    });
  });
});
