import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Contrastes de la palette (globals.css, `:root`) : 4,5:1 pour tout texte (WCAG 2.1, critère 1.4.3), 3:1 pour le bord
 * des champs et l'anneau de focus (critère 1.4.11). Le blanc sur l'orange de la marque ne passe pas : texte noir dessus.
 */
const css = readFileSync(resolve(__dirname, "../globals.css"), "utf8");
const root = css.match(/^:root\s*\{([^}]*)\}/m)?.[1] ?? "";
const tokens = Object.fromEntries([...root.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2].toLowerCase()]));

function color(name: string): string {
  if (name.startsWith("#")) return name;
  if (!tokens[name]) throw new Error(`jeton --${name} absent de :root, ou pas en #rrggbb`);
  return tokens[name];
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [dark, light] = [luminance(color(a)), luminance(color(b))].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const WHITE = "#ffffff";
const SURFACES = ["background", "card", "popover", "muted", "sidebar"];

/** Chaque jeton `x-foreground` se lit sur son fond `x`. `muted-foreground` est vérifié plus bas sur toutes les surfaces. */
const declared = Object.keys(tokens)
  .filter((name) => name.endsWith("-foreground") && name !== "muted-foreground")
  .map((name) => [name, name.slice(0, -"-foreground".length)] as const);

describe("contrastes de la palette", () => {
  it("la palette déclare des paires texte et fond", () => {
    expect(declared.length).toBeGreaterThan(8);
  });

  it.each(declared)("%s sur %s", (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });

  describe.each(SURFACES)("sur la surface %s", (surface) => {
    it.each(["foreground", "muted-foreground", "brand", "sale", "success", "warning", "destructive"])("%s", (text) => {
      expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
    });
  });

  it.each(["input", "ring"])("%s se voit sur le fond et sur les cartes (3:1)", (line) => {
    for (const surface of ["background", "card"]) expect(contrast(line, surface)).toBeGreaterThanOrEqual(3);
  });

  it.each(["orange", "rose", "lilas", "jaune"])("couleur de la marque : noir sur %s", (background) => {
    expect(contrast("foreground", background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["bleu", "vert", "foreground", "brand", "sale"])("couleur de la marque : blanc sur %s", (background) => {
    expect(contrast(WHITE, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["orange", "bleu", "rose", "vert", "lilas", "jaune"])("%s existe en utilitaire Tailwind", (name) => {
    expect(css).toMatch(new RegExp(`--color-${name}:\\s*var\\(--${name}\\);`));
  });
});
