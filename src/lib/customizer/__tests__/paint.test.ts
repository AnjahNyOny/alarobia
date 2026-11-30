import { describe, expect, it } from "vitest";
import { createImageLayer, createTextLayer, defaultDesign, SIDES, TEMPLATES, type CustomizerOptions, type Design } from "../../customization";
import { layoutDesign, PRINT_ZONES, printPixels, type Measure } from "../layout";
import { cylinderSlice, displaceFabric, MOCKUP_FRAME, MOCKUPS, mockupScale, pickLayer, pointerToZone, smoothLuminance } from "../mockup";
import { paintLayout } from "../paint";

const measure: Measure = (text, _font, size) => text.length * size * 0.5;
const options: CustomizerOptions = {
  template: "mug",
  colors: ["blanc", "laterite"],
  textMax: 20,
  allowImage: true,
  surchargeCents: 0,
  imageSurchargeCents: 0,
};
const fontCss = (font: string, px: number) => `${px}px ${font}`;
const photo = { nom: "photo" } as unknown as CanvasImageSource;
const photo2 = { nom: "photo2" } as unknown as CanvasImageSource;

function makeDesign(frontTexts: Parameters<typeof createTextLayer>[0][] = [], frontImages: { file: string; size?: number; x?: number; y?: number; rotation?: number }[] = []): Design {
  return {
    ...defaultDesign(options),
    front: {
      texts: frontTexts.map((t, i) => createTextLayer({ id: `t-${i + 1}`, ...t })),
      images: frontImages.map((im, i) => createImageLayer(im.file, { id: `i-${i + 1}`, ...im })),
    },
  };
}

type Call =
  | { op: "image"; args: number[] }
  | { op: "text"; text: string; x: number; y: number; font: string; fill: string; align: string }
  | { op: "stroke"; text: string; x: number; y: number; stroke: string };

function recorder() {
  const calls: Call[] = [];
  const ctx = {
    font: "",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    lineJoin: "",
    miterLimit: 0,
    textAlign: "",
    textBaseline: "",
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    drawImage(_image: unknown, ...args: number[]) {
      calls.push({ op: "image", args });
    },
    strokeText(text: string, x: number, y: number) {
      calls.push({ op: "stroke", text, x, y, stroke: this.strokeStyle });
    },
    fillText(text: string, x: number, y: number) {
      calls.push({ op: "text", text, x, y, font: this.font, fill: this.fillStyle, align: this.textAlign });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe("paintLayout : multi-calques et échelles", () => {
  const d = makeDesign(
    [{ text: "Anjah sy Aina", color: "laterite", strokeColor: "#ffffff", strokeWidth: 40 }],
    [{ file: "perso-x.jpg", size: 40, x: 20, y: 80 }],
  );
  const layout = layoutDesign("mug", d, measure, 1.5);

  it("peint l'image dans son cadre, puis le contour et le texte par-dessus", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layout, { scale: 4, image: photo, fontCss });
    const box = layout.image!;
    expect(calls[0]).toEqual({ op: "image", args: [box.x * 4, box.y * 4, box.width * 4, box.height * 4] });
    const strokes = calls.filter((c) => c.op === "stroke");
    const texts = calls.filter((c) => c.op === "text");
    expect(strokes).toHaveLength(layout.text!.lines.length);
    expect(texts).toHaveLength(layout.text!.lines.length);
    expect(calls[1].op).toBe("stroke");
    expect(calls[calls.length - 1].op).toBe("text");
  });

  it("peint plusieurs images distinctes depuis une Map", () => {
    const multi = layoutDesign(
      "tshirt",
      makeDesign([], [
        { file: "perso-1.png", size: 40, x: 20, y: 20 },
        { file: "perso-2.png", size: 40, x: 80, y: 80 },
      ]),
      measure,
      new Map([
        ["perso-1.png", 1],
        ["perso-2.png", 1],
      ]),
    );
    const { ctx, calls } = recorder();
    paintLayout(ctx, multi, {
      scale: 2,
      images: new Map([
        ["perso-1.png", photo],
        ["perso-2.png", photo2],
      ]),
      fontCss,
    });
    expect(calls.filter((c) => c.op === "image")).toHaveLength(2);
  });

  it("donne au fichier d'impression exactement ce que montre l'aperçu, agrandi", () => {
    const small = recorder();
    const large = recorder();
    const preview = mockupScale("mug", "front") * 6;
    const print = printPixels("mug").width / PRINT_ZONES.mug.width;
    paintLayout(small.ctx, layout, { scale: preview, image: photo, fontCss: () => "" });
    paintLayout(large.ctx, layout, { scale: print, image: photo, fontCss: () => "" });
    const factor = print / preview;
    small.calls.forEach((call, i) => {
      const other = large.calls[i];
      if (call.op === "image" && other.op === "image") call.args.forEach((value, k) => expect(other.args[k]).toBeCloseTo(value * factor));
      else if (call.op === "text" && other.op === "text") {
        expect(other.text).toBe(call.text);
        expect(other.x).toBeCloseTo(call.x * factor);
        expect(other.y).toBeCloseTo(call.y * factor);
      } else if (call.op === "stroke" && other.op === "stroke") {
        expect(other.text).toBe(call.text);
      } else throw new Error("tracés différents entre l'aperçu et l'impression");
    });
  });
});

describe("MOCKUPS : gabarits photo 2D agrandis et silhouettes", () => {
  it("donne à chaque gabarit et chaque face une zone aux proportions exactes de sa zone imprimable et une silhouette valide", () => {
    for (const template of TEMPLATES) {
      for (const side of SIDES) {
        const { zone, silhouette } = MOCKUPS[template][side];
        expect(zone.width / zone.height, `${template} ${side}`).toBeCloseTo(PRINT_ZONES[template].width / PRINT_ZONES[template].height, 3);
        expect(silhouette.length, `${template} ${side}`).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("garde la zone dans le corps de l'objet, lui-même dans le cadre 0..100", () => {
    for (const template of TEMPLATES) {
      for (const side of SIDES) {
        const { zone, body } = MOCKUPS[template][side];
        expect(zone.x, `${template} ${side}`).toBeGreaterThanOrEqual(body.x);
        expect(zone.y, `${template} ${side}`).toBeGreaterThanOrEqual(body.y);
        expect(zone.x + zone.width, `${template} ${side}`).toBeLessThanOrEqual(body.x + body.width);
        expect(zone.y + zone.height, `${template} ${side}`).toBeLessThanOrEqual(body.y + body.height);
        expect(body.x, `${template} ${side}`).toBeGreaterThanOrEqual(0);
        expect(body.y, `${template} ${side}`).toBeGreaterThanOrEqual(0);
        expect(body.x + body.width, `${template} ${side}`).toBeLessThanOrEqual(MOCKUP_FRAME);
        expect(body.y + body.height, `${template} ${side}`).toBeLessThanOrEqual(MOCKUP_FRAME);
      }
    }
  });
});

describe("projection cylindrique et tissu", () => {
  it("comprime les bords d'une tasse et galbe le centre vers le bas", () => {
    const count = 16;
    const edge = cylinderSlice(0, count, 1.2, 10);
    const center = cylinderSlice(count / 2, count, 1.2, 10);
    expect(edge.dx).toBeCloseTo(0);
    expect(center.dw).toBeGreaterThan(edge.dw);
    expect(center.dy).toBeGreaterThan(edge.dy);
  });

  it("déplace les pixels du calque sur un pli sans modifier une surface unie", () => {
    const w = 16;
    const h = 16;
    const flatBg = new Uint8ClampedArray(w * h * 4).fill(240);
    const flatLum = smoothLuminance(flatBg, w, h, 2);
    const src = new Uint8ClampedArray(w * h * 4);
    const p = (8 * w + 8) * 4;
    src[p] = 20;
    src[p + 1] = 30;
    src[p + 2] = 40;
    src[p + 3] = 255;

    const flatDst = new Uint8ClampedArray(src.length);
    displaceFabric(src, flatDst, flatLum, w, h, 2);
    expect(flatDst[p + 3]).toBe(255);

    const foldLum = new Float32Array(w * h).fill(0.95);
    for (let y = 0; y < h; y++) for (let x = 8; x < w; x++) foldLum[y * w + x] = 0.55;
    const foldDst = new Uint8ClampedArray(src.length);
    displaceFabric(src, foldDst, foldLum, w, h, 2);
    expect(foldDst[p + 3]).toBe(0);
  });
});

describe("pointerToZone et pickLayer", () => {
  it("convertit une coordonnée du cadre en pourcentage borné de la zone", () => {
    const zone = MOCKUPS.tshirt.front.zone;
    expect(pointerToZone(zone.x + zone.width / 2, zone.y + zone.height / 2, zone)).toEqual({ x: 50, y: 50 });
    expect(pointerToZone(0, 0, zone)).toEqual({ x: 0, y: 0 });
    expect(pointerToZone(100, 100, zone)).toEqual({ x: 100, y: 100 });
  });

  it("identifie le calque précis (kind + id) et donne priorité au texte au-dessus", () => {
    const layout = layoutDesign(
      "mug",
      makeDesign([{ text: "Anjah" }], [{ file: "perso-x.jpg", size: 90, x: 50, y: 50 }]),
      measure,
      1,
    );
    expect(pickLayer({ x: PRINT_ZONES.mug.width / 2, y: PRINT_ZONES.mug.height / 2 }, layout)).toEqual({ kind: "text", id: "t-1" });
    expect(pickLayer({ x: layout.image!.x + 1, y: layout.image!.y + 1 }, layout)).toEqual({ kind: "image", id: "i-1" });
    expect(pickLayer({ x: 10, y: 10 }, layoutDesign("mug", makeDesign(), measure))).toBeNull();
  });
});
