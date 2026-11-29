import { describe, expect, it } from "vitest";
import { defaultDesign, SIDES, TEMPLATES, type CustomizerOptions, type Design } from "../../customization";
import { layoutDesign, PRINT_ZONES, printPixels, type Measure } from "../layout";
import { cylinderSlice, displaceFabric, MOCKUP_FRAME, MOCKUPS, mockupScale, pickLayer, pointerToZone, smoothLuminance } from "../mockup";
import { paintLayout } from "../paint";

const measure: Measure = (text, _font, size) => text.length * size * 0.5;
const options: CustomizerOptions = { template: "mug", colors: ["blanc", "laterite"], textMax: 20, allowImage: true, surchargeCents: 0 };
const design = (changes: Partial<Design> = {}): Design => ({ ...defaultDesign(options), ...changes });
const fontCss = (font: string, px: number) => `${px}px ${font}`;
const photo = { nom: "photo" } as unknown as CanvasImageSource;

type Call = { op: "image"; args: number[] } | { op: "text"; text: string; x: number; y: number; font: string; fill: string; align: string };

/** Contexte de dessin qui note ce qu'on lui demande : Node n'a pas de canevas, et seul l'ordre et la place des tracés comptent ici. */
function recorder() {
  const calls: Call[] = [];
  const ctx = {
    font: "",
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    save() {},
    restore() {},
    drawImage(_image: unknown, ...args: number[]) {
      calls.push({ op: "image", args });
    },
    fillText(text: string, x: number, y: number) {
      calls.push({ op: "text", text, x, y, font: this.font, fill: this.fillStyle, align: this.textAlign });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe("paintLayout : le même dessin à toutes les échelles", () => {
  const layout = layoutDesign("mug", design({ text: "Anjah sy Aina", ink: "laterite", image: "perso-x.jpg", imageSize: 40, imageX: 20, imageY: 80 }), measure, 1.5);

  it("peint l'image dans son cadre, à l'échelle demandée", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layout, { scale: 4, image: photo, fontCss });
    const box = layout.image!;
    expect(calls[0]).toEqual({ op: "image", args: [box.x * 4, box.y * 4, box.width * 4, box.height * 4] });
  });

  it("peint chaque ligne centrée sur son point, dans la police, le corps et l'encre du dessin", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layout, { scale: 4, image: photo, fontCss });
    const lines = calls.filter((c) => c.op === "text");
    expect(lines).toHaveLength(layout.text!.lines.length);
    lines.forEach((call, i) => {
      const line = layout.text!.lines[i];
      expect(call).toEqual({ op: "text", text: line.text, x: line.x * 4, y: line.y * 4, font: `${layout.text!.size * 4}px enseigne`, fill: layout.text!.color, align: "center" });
    });
  });

  it("peint le texte par-dessus l'image", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layout, { scale: 1, image: photo, fontCss });
    expect(calls.map((c) => c.op)).toEqual(["image", ...layout.text!.lines.map(() => "text")]);
  });

  it("décale tout le dessin quand la zone n'est pas au coin du canevas", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layout, { scale: 2, x: 30, y: 50, image: photo, fontCss });
    const box = layout.image!;
    expect(calls[0]).toEqual({ op: "image", args: [30 + box.x * 2, 50 + box.y * 2, box.width * 2, box.height * 2] });
    const first = calls.find((c) => c.op === "text")!;
    expect(first).toMatchObject({ x: 30 + layout.text!.lines[0].x * 2, y: 50 + layout.text!.lines[0].y * 2 });
  });

  it("ne peint pas l'image tant qu'elle n'est pas chargée, mais peint le texte", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layout, { scale: 1, image: null, fontCss });
    expect(calls.every((c) => c.op === "text")).toBe(true);
    expect(calls.length).toBeGreaterThan(0);
  });

  it("ne peint rien pour un objet sans texte ni image", () => {
    const { ctx, calls } = recorder();
    paintLayout(ctx, layoutDesign("mug", design(), measure), { scale: 4, image: null, fontCss });
    expect(calls).toEqual([]);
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
      } else throw new Error("tracés différents entre l'aperçu et l'impression");
    });
  });
});

describe("MOCKUPS : gabarits photo 2D", () => {
  it("donne à chaque gabarit et chaque face une zone aux proportions exactes de sa zone imprimable", () => {
    for (const template of TEMPLATES) {
      for (const side of SIDES) {
        const { zone } = MOCKUPS[template][side];
        expect(zone.width / zone.height, `${template} ${side}`).toBeCloseTo(PRINT_ZONES[template].width / PRINT_ZONES[template].height, 3);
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

  it("donne l'échelle de la zone, en unités du cadre par millimètre", () => {
    expect(mockupScale("tshirt", "front") * PRINT_ZONES.tshirt.width).toBeCloseTo(MOCKUPS.tshirt.front.zone.width);
    expect(mockupScale("short", "back") * PRINT_ZONES.short.width).toBeCloseTo(MOCKUPS.short.back.zone.width);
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

    // Pli vertical marqué : la luminance baisse brusquement à droite.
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

  it("tient compte de l'angle d'inclinaison de la zone (short)", () => {
    const zone = MOCKUPS.short.front.zone;
    expect(pointerToZone(zone.x + zone.width / 2, zone.y + zone.height / 2, zone, -5)).toEqual({ x: 50, y: 50 });
  });

  it("donne la priorité au texte quand texte et image se superposent", () => {
    const layout = layoutDesign("mug", design({ text: "Anjah", image: "perso-x.jpg", imageSize: 90, imageX: 50, imageY: 50 }), measure, 1);
    expect(pickLayer({ x: PRINT_ZONES.mug.width / 2, y: PRINT_ZONES.mug.height / 2 }, layout)).toBe("text");
    expect(pickLayer({ x: layout.image!.x + 1, y: layout.image!.y + 1 }, layout)).toBe("image");
    expect(pickLayer({ x: 10, y: 10 }, layoutDesign("mug", design(), measure))).toBeNull();
  });
});
