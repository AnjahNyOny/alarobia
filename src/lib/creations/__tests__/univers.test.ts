import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HEX_COLOR, MAX_TEXT, textLength } from "@/lib/customization";
import { POLICES } from "../polices";
import { CLES_UNIVERS, enCapitales, IMAGE_USURE, imagesUnivers, limiteTexte, motsPeints, POLICES_UNIVERS, UNIVERS, vignetteUnivers } from "../univers";
import { ajusterBoite, placerVertical } from "../univers-textes.js";

const PUBLIC = path.resolve(import.meta.dirname, "../../../../public");
const designs = CLES_UNIVERS.map((cle) => [cle, UNIVERS[cle]] as const);

describe("ajusterBoite", () => {
  it("remplit la boîte quand l'étirement demandé est permis", () => {
    expect(ajusterBoite(200, 100, [10, 20, 400, 300], 2, "mm")).toEqual({ sx: 2, sy: 3, x: 10, y: 20 });
  });
  it("borne l'étirement d'un mot court et le centre", () => {
    // sx voulu 10, sy 1, étirement 2 : sx = 2, encre de 200 centrée dans 1000.
    expect(ajusterBoite(100, 100, [0, 0, 1000, 100], 2, "mm")).toEqual({ sx: 2, sy: 1, x: 400, y: 0 });
  });
  it("borne l'écrasement d'un mot long et le centre en hauteur", () => {
    expect(ajusterBoite(1000, 100, [0, 50, 500, 200], 1.5, "mm")).toEqual({ sx: 0.5, sy: 0.75, x: 0, y: 112.5 });
  });
  it("suit l'ancrage : gauche ou droite, haut ou bas", () => {
    expect(ajusterBoite(100, 100, [0, 0, 1000, 100], 1, "gm")).toMatchObject({ x: 0 });
    expect(ajusterBoite(100, 100, [0, 0, 1000, 100], 1, "dm")).toMatchObject({ x: 900 });
    expect(ajusterBoite(1000, 100, [0, 0, 1000, 300], 1, "mh")).toMatchObject({ y: 0 });
    expect(ajusterBoite(1000, 100, [0, 0, 1000, 300], 1, "mb")).toMatchObject({ y: 200 });
  });
});

describe("placerVertical", () => {
  const colonne = { x: 0, y: 136, taille: 100, pas: 1, place: 400 };
  it("garde la taille du dessin tant que les signes tiennent", () => {
    expect(placerVertical(3, colonne)).toEqual({ taille: 100, lignes: [136, 236, 336] });
  });
  it("resserre et réduit quand il y en a trop", () => {
    const { taille, lignes } = placerVertical(8, colonne);
    expect(taille).toBe(50);
    expect(lignes[1] - lignes[0]).toBe(50);
    expect(lignes[7]).toBeLessThan(136 - 36 - 50 + 400);
  });
  it("centre un mot court dans son enseigne", () => {
    const { lignes } = placerVertical(2, { ...colonne, centre: true });
    expect((lignes[0] + lignes[1]) / 2 - 36).toBe(250);
  });
});

describe("descriptions des designs", () => {
  it("sont vingt-deux", () => expect(designs).toHaveLength(22));

  it.each(designs)("%s : proportions, polices, encres et longueurs valables", (_, d) => {
    expect(d.L).toBe(1000);
    expect(d.H).toBeGreaterThan(0);
    expect(d.textes.length).toBeGreaterThan(0);
    expect(d.textes[0].modele).toContain("@");
    for (const t of d.textes) {
      expect(textLength(t.exemple)).toBeLessThanOrEqual(t.max);
      expect(t.max).toBeLessThanOrEqual(MAX_TEXT);
      if (t.majuscules) expect(t.exemple).toBe(t.exemple.toUpperCase());
    }
    for (const t of [...d.textes, ...(d.derives ?? [])]) {
      expect(POLICES_UNIVERS).toHaveProperty(t.police);
      for (const p of t.passes) {
        if (typeof p.encre === "string") expect(p.encre).toMatch(HEX_COLOR);
        if (p.contour) expect(p.contour).toMatch(HEX_COLOR);
      }
    }
    for (const c of [d.tissu, ...d.encres]) expect(c).toMatch(HEX_COLOR);
  });

  it("n'ajoutent aucune écriture à celles que le client choisit", () => {
    expect(Object.keys(POLICES)).toHaveLength(21);
  });

  it.each(designs)("%s : ses images existent", (cle, d) => {
    const images = (["ecran", "impression"] as const).flatMap((t) => Object.values(imagesUnivers(cle, t)));
    expect(images.filter(Boolean)).toHaveLength(d.dessus ? 4 : 2);
    for (const image of [...images, vignetteUnivers(cle), IMAGE_USURE]) if (image) expect(existsSync(path.join(PUBLIC, image)), image).toBe(true);
  });
});

describe("textes d'un design", () => {
  it("écrit les textes d'exemple, et le katakana du prénom", () => {
    expect(motsPeints("manga-regards", ["MIORA", "ÉPISODE 03 : LE DUEL"])).toEqual({ textes: ["MIORA", "ÉPISODE 03 : LE DUEL"], derives: ["ミオラ"] });
    expect(motsPeints("anime-mecha", ["TAHINA", "PILOTE Nº 04"]).derives).toEqual(["タヒナ専用機"]);
    for (const [cle, d] of designs) expect(motsPeints(cle, d.textes.map((t) => t.exemple)).derives).toEqual((d.derives ?? []).map((t) => t.exemple));
  });
  it("laisse vide le katakana qu'il ne sait pas écrire, suffixe compris", () => {
    expect(motsPeints("anime-mecha", ["R2D2", ""]).derives).toEqual([""]);
    expect(motsPeints("anime-mecha", []).textes).toEqual(["", ""]);
  });
  it("met en capitales ce que le dessin écrit en capitales", () => {
    expect(enCapitales("anime-heroine", ["Zoé", "la lame"])).toEqual(["ZOÉ", "LA LAME"]);
    expect(enCapitales("anime-magique", ["Soa", "pilote"])).toEqual(["Soa", "PILOTE"]);
  });
  it("coupe au plus court de la limite du dessin et de celle du produit", () => {
    expect(limiteTexte("anime-heroine", 0, 40)).toBe(16);
    expect(limiteTexte("anime-heroine", 0, 12)).toBe(12);
  });
});
