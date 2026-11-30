import { describe, expect, it } from "vitest";
import { createImageLayer, createTextLayer, defaultDesign, graphemes, TEMPLATES, type CustomizerOptions, type Design, type ImageLayer, type TextLayer } from "../../customization";
import { layoutDesign, PRINT_ZONES, printPixels, type Layout, type Measure } from "../layout";

// Mesure de remplacement : chaque caractère visible occupe la moitié du corps. Le navigateur fournit la vraie (texture.ts).
const measure: Measure = (text, _font, size) => graphemes(text).length * size * 0.5;

const options: CustomizerOptions = {
  template: "mug",
  colors: ["blanc", "laterite"],
  textMax: 20,
  allowImage: true,
  surchargeCents: 0,
  imageSurchargeCents: 0,
};
const image = "perso-0b9f6c1e-7a52-4c1d-9e0f-3a1b2c3d4e5f.jpg";
const image2 = "perso-1b9f6c1e-7a52-4c1d-9e0f-3a1b2c3d4e5f.png";

function makeDesign(opts: {
  text?: Partial<TextLayer>;
  texts?: Partial<TextLayer>[];
  image?: Partial<ImageLayer> & { file: string };
  images?: (Partial<ImageLayer> & { file: string })[];
  color?: string;
} = {}): Design {
  const base = defaultDesign(options);
  const texts = opts.texts
    ? opts.texts.map((t, i) => createTextLayer({ id: `t-${i + 1}`, ...t }))
    : opts.text
      ? [createTextLayer({ id: "t-1", ...opts.text })]
      : [];
  const images = opts.images
    ? opts.images.map((im, i) => createImageLayer(im.file, { id: `i-${i + 1}`, ...im }))
    : opts.image
      ? [createImageLayer(opts.image.file, { id: "i-1", ...opts.image })]
      : [];
  return { ...base, color: opts.color ?? base.color, front: { texts, images } };
}

const zone = PRINT_ZONES.mug;
const margin = Math.min(zone.width, zone.height) * 0.015;
const EPSILON = 1e-6;

/** Tout ce qui est dessiné reste dans la zone imprimable, marges comprises. */
function expectInsideZone(layout: Layout, label = "") {
  const m = Math.min(layout.width, layout.height) * 0.015;
  for (const text of layout.texts) {
    for (const line of text.lines) {
      expect(line.width, `${label} largeur de « ${line.text} »`).toBeLessThanOrEqual(layout.width - 2 * m + EPSILON);
      expect(line.y - text.lineHeight / 2, `${label} haut de « ${line.text} »`).toBeGreaterThanOrEqual(m - EPSILON);
      expect(line.y + text.lineHeight / 2, `${label} bas de « ${line.text} »`).toBeLessThanOrEqual(layout.height - m + EPSILON);
    }
  }
  for (const img of layout.images) {
    const { x, y, width, height } = img;
    expect(x, `${label} image à gauche`).toBeGreaterThanOrEqual(m - EPSILON);
    expect(y, `${label} image en haut`).toBeGreaterThanOrEqual(m - EPSILON);
    expect(x + width, `${label} image à droite`).toBeLessThanOrEqual(layout.width - m + EPSILON);
    expect(y + height, `${label} image en bas`).toBeLessThanOrEqual(layout.height - m + EPSILON);
  }
}

describe("layoutDesign : zone", () => {
  it("rend la zone imprimable agrandie du gabarit, en millimètres", () => {
    expect(layoutDesign("mug", makeDesign(), measure)).toEqual({ width: zone.width, height: zone.height, texts: [], images: [], text: null, image: null });
    expect(layoutDesign("tshirt", makeDesign(), measure)).toMatchObject(PRINT_ZONES.tshirt);
    expect(PRINT_ZONES.tshirt.width * PRINT_ZONES.tshirt.height).toBeGreaterThan(150_000);
    expect(PRINT_ZONES.short.width * PRINT_ZONES.short.height).toBeGreaterThan(100_000);
  });
});

describe("layoutDesign : texte(s)", () => {
  it("place un texte court sur une ligne, centré, à la taille demandée", () => {
    const { text } = layoutDesign("mug", makeDesign({ text: { text: "Anjah", size: 50, y: 50 } }), measure);
    expect(text?.lines).toHaveLength(1);
    expect(text?.lines[0]).toMatchObject({ text: "Anjah", x: zone.width / 2 });
    expect(text?.lines[0].y).toBeCloseTo(zone.height / 2);
  });
  it("grossit avec le réglage de taille et supporte plusieurs textes sur la même face", () => {
    const small = layoutDesign("mug", makeDesign({ text: { text: "Aina", size: 0 } }), measure).text!;
    const large = layoutDesign("mug", makeDesign({ text: { text: "Aina", size: 100 } }), measure).text!;
    expect(large.size).toBeGreaterThan(small.size * 3);

    const multi = layoutDesign("mug", makeDesign({ texts: [{ text: "Haut", y: 10 }, { text: "Bas", y: 90 }] }), measure);
    expect(multi.texts).toHaveLength(2);
    expect(multi.texts[0].lines[0].y).toBeLessThan(multi.texts[1].lines[0].y);
  });
  it("porte la police, la teinte hexadécimale libre et le contour éventuel", () => {
    const { text } = layoutDesign(
      "mug",
      makeDesign({ text: { text: "Anjah", font: "gothique", color: "#ff3366", strokeColor: "#141416", strokeWidth: 50 } }),
      measure,
    );
    expect(text).toMatchObject({ font: "gothique", color: "#ff3366", strokeColor: "#141416" });
    expect(text!.strokeWidthMm).toBeGreaterThan(0);
  });
  it("passe à la ligne et réduit le corps sans jamais couper un mot ni sortir de la zone", () => {
    const layout = layoutDesign("mug", makeDesign({ text: { text: "Bon anniversaire Anjah", size: 100 } }), measure);
    expect(layout.text!.lines.length).toBeGreaterThan(1);
    expectInsideZone(layout);
    expectInsideZone(layoutDesign("mug", makeDesign({ text: { text: "a".repeat(200), size: 100 } }), measure));
  });
  it("mesure un émoji composé comme un seul caractère", () => {
    const { text } = layoutDesign("mug", makeDesign({ text: { text: "👨‍👩‍👧 Aina 🌺", size: 40 } }), measure);
    expect(text!.lines[0].width).toBeCloseTo(8 * text!.size * 0.5);
  });
});

describe("layoutDesign : image(s)", () => {
  it("attend les proportions et place plusieurs images indépendamment sur la même face", () => {
    expect(layoutDesign("mug", makeDesign({ image: { file: image } }), measure).images).toEqual([]);
    const multi = layoutDesign(
      "tshirt",
      makeDesign({
        images: [
          { file: image, size: 40, x: 0, y: 0 },
          { file: image2, size: 50, x: 100, y: 100 },
        ],
      }),
      measure,
      new Map([
        [image, 2],
        [image2, 0.5],
      ]),
    );
    expect(multi.images).toHaveLength(2);
    expect(multi.images[0].width / multi.images[0].height).toBeCloseTo(2);
    expect(multi.images[1].width / multi.images[1].height).toBeCloseTo(0.5);
    expectInsideZone(multi);
  });
  it("couvre quasi toute la surface à taille 100", () => {
    const box = layoutDesign("mug", makeDesign({ image: { file: image, size: 100 } }), measure, 2).image!;
    expect(box.width).toBeCloseTo(zone.width - 2 * margin);
    expect(box.width / box.height).toBeCloseTo(2);
  });
});

describe("layoutDesign : tous les gabarits", () => {
  it("garde textes et images dans la zone pour toutes les combinaisons", () => {
    const texts = ["A", "Anjah", "Bon anniversaire Anjah", "🌺 L'île d’Aina 🌺"];
    const steps = [0, 50, 100];
    for (const template of TEMPLATES)
      for (const text of texts)
        for (const ratio of [0.4, 1, 2.5])
          for (const size of steps)
            for (const position of steps) {
              const layout = layoutDesign(
                template,
                makeDesign({ text: { text, size, x: position, y: position }, image: { file: image, size, x: position, y: 100 - position } }),
                measure,
                ratio,
              );
              expectInsideZone(layout, `${template} « ${text} »`);
            }
  });
});

describe("printPixels", () => {
  it("donne au fichier d'impression 1600 pixels de grand côté, aux proportions de la zone", () => {
    for (const template of TEMPLATES) {
      const p = printPixels(template);
      const z = PRINT_ZONES[template];
      expect(Math.max(p.width, p.height)).toBe(1600);
      expect(p.width / p.height).toBeCloseTo(z.width / z.height, 2);
    }
  });
  it("imprime la tasse à 300 points par pouce au moins", () => {
    expect(printPixels("mug").width / (PRINT_ZONES.mug.width / 25.4)).toBeGreaterThanOrEqual(300);
  });
});
