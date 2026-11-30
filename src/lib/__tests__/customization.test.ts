import { describe, expect, it } from "vitest";
import {
  cleanText,
  contrast,
  countImages,
  createImageLayer,
  createTextLayer,
  customizedUnitPrice,
  customizerOptions,
  defaultDesign,
  describeDesign,
  FONT_CATALOG,
  FONTS,
  inkFor,
  isPrinted,
  MAX_TOTAL_IMAGES,
  parseCustomSettings,
  parseDesign,
  pricingBreakdown,
  printedSidesCount,
  readOrderDesign,
  resolveColor,
  sameDesign,
  textLength,
  type CustomizerOptions,
} from "../customization";

const mug: CustomizerOptions = {
  template: "mug",
  colors: ["blanc", "laterite", "indigo"],
  textMax: 20,
  allowImage: true,
  surchargeCents: 300_000,
  imageSurchargeCents: 150_000,
};
const image1 = "perso-0b9f6c1e-7a52-4c1d-9e0f-3a1b2c3d4e5f.jpg";
const image2 = "perso-1b9f6c1e-7a52-4c1d-9e0f-3a1b2c3d4e5f.png";
const image3 = "perso-2b9f6c1e-7a52-4c1d-9e0f-3a1b2c3d4e5f.webp";

describe("customizerOptions", () => {
  const base = {
    customTemplate: "mug",
    customColors: "blanc,laterite",
    customTextMax: 20,
    customImage: true,
    customSurchargeCents: 300_000,
    customImageSurchargeCents: 150_000,
  };
  it("renvoie null pour un produit sans gabarit ou au gabarit inconnu", () => {
    expect(customizerOptions({ ...base, customTemplate: "" })).toBeNull();
    expect(customizerOptions({ ...base, customTemplate: "voiture" })).toBeNull();
  });
  it("lit le gabarit, les couleurs, le texte, l'image et les suppléments", () => {
    expect(customizerOptions(base)).toEqual({
      template: "mug",
      colors: ["blanc", "laterite"],
      textMax: 20,
      allowImage: true,
      surchargeCents: 300_000,
      imageSurchargeCents: 150_000,
    });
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

describe("collection de polices", () => {
  it("propose au moins 30 polices uniques incluant les 4 polices de base et les polices exotiques", () => {
    expect(FONT_CATALOG.length).toBeGreaterThanOrEqual(30);
    expect(new Set(FONTS).size).toBe(FONTS.length);
    for (const key of ["enseigne", "ronde", "classique", "manuscrite", "gothique", "orientale", "graffiti", "cyber"]) {
      expect(FONTS).toContain(key);
    }
  });
});

describe("cleanText et textLength", () => {
  it("nettoie espaces, retours à la ligne et caractères invisibles tout en gardant émojis et accents", () => {
    expect(cleanText("  Anjah   Rakoto ")).toBe("Anjah Rakoto");
    expect(cleanText("Anjah\n\tRakoto\r\n2026")).toBe("Anjah Rakoto 2026");
    expect(cleanText("Mi\u0000o​ra‮")).toBe("Miora");
    expect(cleanText("   \n ")).toBe("");
    expect(cleanText("L'île d’Aina 🌺")).toBe("L'île d’Aina 🌺");
  });
  it("compte les graphèmes composés pour un seul caractère", () => {
    expect(textLength("👨‍👩‍👧")).toBe(1);
    expect(textLength("Aina 🌺")).toBe(6);
    expect(textLength("é")).toBe(1);
  });
});

describe("parseDesign", () => {
  const legacyInput = {
    side: "front" as const,
    color: "laterite" as const,
    text: "Anjah",
    font: "ronde" as const,
    ink: "blanc" as const,
    textSize: 60,
    textX: 50,
    textY: 40,
    image: null,
    imageSize: 50,
    imageX: 50,
    imageY: 50,
  };

  it("convertit l'ancien format plat vers la face demandée (front ou back)", () => {
    const front = parseDesign(legacyInput, mug);
    expect(front.ok).toBe(true);
    if (front.ok) {
      expect(front.design.front.texts).toHaveLength(1);
      expect(front.design.front.texts[0]).toMatchObject({ text: "Anjah", font: "ronde", color: "blanc", size: 60, x: 50, y: 40 });
      expect(front.design.back.texts).toEqual([]);
    }
    const back = parseDesign({ ...legacyInput, side: "back" }, mug);
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.design.front.texts).toEqual([]);
      expect(back.design.back.texts[0]?.text).toBe("Anjah");
    }
  });

  it("accepte un dessin complet avec devant et arrière indépendants, textes et images multiples, couleurs hex et polices exotiques", () => {
    const input = {
      side: "back",
      color: "#23479C",
      front: {
        texts: [
          { id: "t1", text: "Alarobia", font: "gothique", color: "#ffdd00", strokeColor: "#141416", strokeWidth: 40, size: 70, x: 50, y: 30, rotation: -12 },
          { id: "t2", text: "Tana", font: "orientale", color: "#ffffff", size: 40, x: 50, y: 80, rotation: 0 },
        ],
        images: [{ id: "i1", file: image1, size: 80, x: 50, y: 50, rotation: 5 }],
      },
      back: {
        texts: [{ id: "t3", text: "2026", font: "cyber", color: "#06b6d4", size: 60, x: 50, y: 20, rotation: 0 }],
        images: [
          { id: "i2", file: image2, size: 50, x: 25, y: 60, rotation: 0 },
          { id: "i3", file: image3, size: 50, x: 75, y: 60, rotation: 15 },
        ],
      },
    };
    const res = parseDesign(input, mug);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.design.color).toBe("#23479c");
      expect(res.design.front.texts).toHaveLength(2);
      expect(res.design.front.texts[0]).toMatchObject({ font: "gothique", color: "#ffdd00", strokeColor: "#141416", strokeWidth: 40, rotation: -12 });
      expect(res.design.front.images).toHaveLength(1);
      expect(res.design.back.texts).toHaveLength(1);
      expect(res.design.back.images).toHaveLength(2);
    }
  });

  it("refuse une couleur invalide ou absente", () => {
    expect(parseDesign({ ...legacyInput, color: "fuchsia" }, mug)).toEqual({ ok: false, error: "color" });
    expect(parseDesign({ ...legacyInput, color: "#123" }, mug)).toEqual({ ok: false, error: "color" });
    expect(parseDesign({ ...legacyInput, color: undefined }, mug)).toEqual({ ok: false, error: "color" });
  });

  it("refuse un texte trop long et accepte jusqu'à la limite exacte (émojis inclus)", () => {
    expect(parseDesign({ ...legacyInput, text: "a".repeat(200) }, mug)).toEqual({ ok: false, error: "textTooLong" });
    const text = "🌺".repeat(20);
    const res = parseDesign({ ...legacyInput, text }, mug);
    expect(res.ok && res.design.front.texts[0]?.text).toBe(text);
  });

  it("valide chaque nom de fichier image et limite le total à MAX_TOTAL_IMAGES", () => {
    for (const bad of ["../../etc/passwd", "photo.jpg", "/uploads/" + image1, "perso-123.svg", 42]) {
      expect(parseDesign({ ...legacyInput, image: bad }, mug), String(bad)).toEqual({ ok: false, error: "image" });
    }
    expect(parseDesign({ ...legacyInput, image: image1 }, { ...mug, allowImage: false })).toEqual({ ok: false, error: "image" });

    const tooMany = {
      side: "front",
      color: "blanc",
      front: { texts: [], images: Array.from({ length: 6 }, (_, i) => ({ id: `f${i}`, file: image1, size: 50, x: 50, y: 50, rotation: 0 })) },
      back: { texts: [], images: Array.from({ length: 5 }, (_, i) => ({ id: `b${i}`, file: image2, size: 50, x: 50, y: 50, rotation: 0 })) },
    };
    expect(MAX_TOTAL_IMAGES).toBe(10);
    expect(parseDesign(tooMany, mug)).toEqual({ ok: false, error: "tooManyImages" });
  });

  it("ramène une police inconnue sur enseigne et borne tailles, positions et rotations", () => {
    const res = parseDesign(
      {
        side: "front",
        color: "blanc",
        front: {
          texts: [{ id: "t1", text: "Test", font: "inconnue", color: "#111111", size: 250, x: -12, y: 999, rotation: 400 }],
          images: [{ id: "i1", file: image1, size: "abc", x: 33.6, y: null, rotation: -400 }],
        },
        back: { texts: [], images: [] },
      },
      mug,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.design.front.texts[0]).toMatchObject({ font: "enseigne", size: 100, x: 0, y: 100, rotation: 180 });
      expect(res.design.front.images[0]).toMatchObject({ size: 65, x: 34, y: 50, rotation: -180 });
    }
  });
});

describe("defaultDesign et inkFor", () => {
  it("part de la face avant vide avec une couleur valide", () => {
    const design = defaultDesign(mug);
    expect(design).toEqual({ side: "front", color: "blanc", front: { texts: [], images: [] }, back: { texts: [], images: [] } });
    expect(contrast(resolveColor(inkFor(design.color)), resolveColor(design.color))).toBeGreaterThan(4.5);
    expect(parseDesign(design, mug)).toEqual({ ok: true, design });
  });
  it("choisit une encre lisible même pour une couleur hexadécimale libre", () => {
    expect(inkFor("#141416")).toBe("blanc");
    expect(inkFor("#f7f5f0")).toBe("indigo");
    expect(inkFor("laterite", "blanc")).toBe("blanc");
  });
});

describe("prix dynamique (faces imprimées + images supplémentaires)", () => {
  const base = defaultDesign(mug); // surchargeCents: 300_000, imageSurchargeCents: 150_000

  it("n'ajoute aucun supplément sans texte ni image", () => {
    expect(isPrinted(base)).toBe(false);
    expect(printedSidesCount(base)).toBe(0);
    expect(countImages(base)).toBe(0);
    expect(customizedUnitPrice(1_200_000, mug, base)).toBe(1_200_000);
  });

  it("compte 1× le supplément pour une face imprimée (texte seul ou 1 image)", () => {
    const withText = { ...base, front: { texts: [createTextLayer({ text: "Anjah" })], images: [] } };
    const withOneImg = { ...base, front: { texts: [], images: [createImageLayer(image1)] } };
    expect(customizedUnitPrice(1_200_000, mug, withText)).toBe(1_500_000);
    expect(customizedUnitPrice(1_200_000, mug, withOneImg)).toBe(1_500_000);
  });

  it("double le supplément d'impression quand devant ET arrière sont personnalisés", () => {
    const both = {
      ...base,
      front: { texts: [createTextLayer({ text: "Devant" })], images: [] },
      back: { texts: [createTextLayer({ text: "Arrière" })], images: [] },
    };
    expect(printedSidesCount(both)).toBe(2);
    expect(customizedUnitPrice(1_200_000, mug, both)).toBe(1_800_000);
  });

  it("facture chaque image supplémentaire au-delà de la première, sur une ou deux faces", () => {
    const oneSide3Imgs = {
      ...base,
      front: { texts: [], images: [createImageLayer(image1), createImageLayer(image2), createImageLayer(image3)] },
    };
    expect(pricingBreakdown(mug, oneSide3Imgs)).toEqual({
      printedSides: 1,
      imageCount: 3,
      extraImages: 2,
      sideSurchargeCents: 300_000,
      imageSurchargeCents: 300_000,
      totalSurchargeCents: 600_000,
    });
    expect(customizedUnitPrice(1_200_000, mug, oneSide3Imgs)).toBe(1_800_000);

    const twoSides3Imgs = {
      ...base,
      front: { texts: [createTextLayer({ text: "A" })], images: [createImageLayer(image1), createImageLayer(image2)] },
      back: { texts: [], images: [createImageLayer(image3)] },
    };
    // 2 faces × 300_000 + 2 images suppl. × 150_000 = 900_000
    expect(customizedUnitPrice(1_200_000, mug, twoSides3Imgs)).toBe(2_100_000);
  });
});

describe("sameDesign", () => {
  const base = {
    ...defaultDesign(mug),
    front: { texts: [createTextLayer({ id: "a", text: "Anjah", color: "#1f2547" })], images: [] },
  };
  it("ignore l'onglet actif (`side`) et les identifiants de calques", () => {
    const clone = {
      ...base,
      side: "back" as const,
      front: { texts: [createTextLayer({ id: "z", text: "Anjah", color: "indigo" })], images: [] },
    };
    expect(sameDesign(base, clone)).toBe(true);
  });
  it("distingue une couleur d'objet, un texte, une face ou une image différente", () => {
    expect(sameDesign(base, { ...base, color: "#141416" })).toBe(false);
    expect(sameDesign(base, { ...base, back: base.front, front: { texts: [], images: [] } })).toBe(false);
    expect(sameDesign(base, { ...base, front: { texts: base.front.texts, images: [createImageLayer(image1)] } })).toBe(false);
  });
});

describe("describeDesign et readOrderDesign", () => {
  it("résume une personnalisation double face avec plusieurs images", () => {
    const d = {
      ...defaultDesign(mug),
      color: "#23479c",
      front: { texts: [createTextLayer({ text: "Anjah" })], images: [createImageLayer(image1)] },
      back: { texts: [createTextLayer({ text: "2026" })], images: [createImageLayer(image2)] },
    };
    expect(describeDesign(d)).toEqual({
      side: "front",
      sides: ["front", "back"],
      color: "#23479c",
      text: "Anjah",
      texts: ["Anjah", "2026"],
      hasImage: true,
      imageCount: 2,
    });
  });

  it("relit une ancienne commande figée plate et une nouvelle commande double face", () => {
    const legacy = { template: "mug", side: "back", color: "laterite", text: "Anjah", font: "manuscrite", ink: "blanc", textSize: 70, textX: 25, textY: 30, image: image1, imageSize: 40, imageX: 20, imageY: 80 };
    const read = readOrderDesign(JSON.stringify(legacy));
    expect(read?.template).toBe("mug");
    expect(read?.design.back.texts[0]).toMatchObject({ text: "Anjah", font: "manuscrite", color: "blanc" });
    expect(read?.design.back.images[0]?.file).toBe(image1);

    expect(readOrderDesign(null)).toBeNull();
    expect(readOrderDesign('{"template":"mug","color":')).toBeNull();
    expect(readOrderDesign(JSON.stringify({ ...legacy, template: "voiture" }))).toBeNull();
    expect(readOrderDesign(JSON.stringify({ ...legacy, image: "../../.env" }))).toBeNull();
  });
});

describe("parseCustomSettings", () => {
  const input = { template: "tshirt", colors: ["indigo", "blanc"], textMax: "20", image: true, surcharge: "2 500", imageSurcharge: "1 000" };
  const price = 1_000_000;

  it("valide le supplément par face et le supplément par image supplémentaire", () => {
    expect(parseCustomSettings(input, price)).toEqual({
      ok: true,
      data: {
        customTemplate: "tshirt",
        customColors: "blanc,indigo",
        customTextMax: 20,
        customImage: true,
        customSurchargeCents: 250_000,
        customImageSurchargeCents: 100_000,
      },
    });
  });
  it("sans gabarit, n'écrit que le gabarit vide", () => {
    expect(parseCustomSettings({ template: "", colors: [], textMax: "abc", image: true, surcharge: "-5" }, price)).toEqual({ ok: true, data: { customTemplate: "" } });
  });
  it("refuse un supplément d'image invalide ou négatif", () => {
    expect(parseCustomSettings({ ...input, imageSurcharge: "-50" }, price)).toEqual({
      ok: false,
      errors: { customImageSurcharge: "surcharge" },
    });
  });
  it("refuse un produit personnalisable sans texte ni image autorisés", () => {
    expect(parseCustomSettings({ template: "mug", colors: [], textMax: "0", image: false, surcharge: "" }, price)).toEqual({
      ok: false,
      errors: { customTextMax: "nothingAllowed" },
    });
  });
});
