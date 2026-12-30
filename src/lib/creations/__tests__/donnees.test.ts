import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/lib/customization";
import { afficheUnNom, CREATIONS, type CleCreation } from "../creations";
import { DESSINS } from "../dessins";
import { CREATIONS_SANS_NOM, dimensionsCreation, imageCreation, imageFabriquee, IMAGES_CREATIONS, imagesParNom } from "../images";
import { OBJETS, type CleObjet } from "../objets";
import { lienGoogleFonts, POLICES, policesDe } from "../polices";
import { FORMES } from "../dessins";

const PUBLIC = path.resolve(import.meta.dirname, "../../../../public");
const objets = Object.entries(OBJETS);
const creations = Object.entries(CREATIONS);

/** Dimensions d'un WebP, lues dans son en-tête (VP8, VP8L ou VP8X). */
function tailleWebp(fichier: string) {
  const b = readFileSync(fichier);
  const genre = b.toString("latin1", 12, 16);
  if (genre === "VP8X") return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  if (genre === "VP8L") {
    const n = b.readUInt32LE(21);
    return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 };
  }
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

describe("objets", () => {
  it.each(objets)("%s : zone d'impression dans l'image, modèle du catalogue connu", (_, { zone: [x, y, l, h], modele }) => {
    for (const n of [x, y, l, h]) expect(n).toBeGreaterThan(0);
    expect(x + l).toBeLessThanOrEqual(1);
    expect(y + h).toBeLessThanOrEqual(1);
    expect(TEMPLATES).toContain(modele);
  });

  it.each(objets)("%s : les dimensions déclarées sont celles du fichier", (_, { image, dimensions: [width, height] }) => {
    expect(tailleWebp(path.join(PUBLIC, image))).toEqual({ width, height });
  });
});

describe("créations", () => {
  it.each(creations)("%s ne cite que des polices, formes, dessins et photos qui existent", (_, creation) => {
    for (const calque of creation.calques) {
      if (calque.type === "texte") expect(POLICES).toHaveProperty(calque.police);
      if (calque.type === "forme") expect(FORMES).toHaveProperty(calque.forme);
      if (calque.type === "dessin") expect(DESSINS).toHaveProperty(calque.dessin);
      if (calque.type === "photo") {
        expect(existsSync(path.join(PUBLIC, calque.source))).toBe(true);
        if (calque.decoupe !== "libre") expect(FORMES).toHaveProperty(calque.decoupe);
      }
    }
  });

  it("dit si une création écrit un prénom", () => {
    expect(afficheUnNom(CREATIONS.royal)).toBe(true);
    expect(afficheUnNom(CREATIONS.dada)).toBe(false);
  });

  it("la liste des créations sans prénom est à jour", () => {
    const sansNom = creations.filter(([, c]) => !afficheUnNom(c)).map(([cle]) => cle);
    expect([...CREATIONS_SANS_NOM].sort()).toEqual(sansNom.sort());
  });
});

describe("polices", () => {
  it("ne retient que les polices des textes d'une création, une fois chacune", () => {
    expect(policesDe(CREATIONS.tiako)).toEqual(["beignet"]);
    expect(policesDe(CREATIONS.taxi).sort()).toEqual(["baseball", "enseigne"]);
    expect(policesDe(CREATIONS.ecusson)).toEqual([]);
  });

  it("demande à Google une seule famille, avec sa graisse", () => {
    expect(lienGoogleFonts(POLICES.calligraphie)).toBe("https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap");
    expect(lienGoogleFonts(POLICES.ronde)).toBe("https://fonts.googleapis.com/css2?family=Baloo+2:wght@700&display=swap");
  });
});

describe("imageCreation", () => {
  it("compose un nom prévisible : objet, création, prénom, couleur", () => {
    expect(imageCreation("gourde", "debout2", "Miora", "#FFD0E4")).toBe("/creations/gourde-debout2-miora-ffd0e4.webp");
    expect(imageCreation("tasse", "foot", "Éloïse")).toBe("/creations/tasse-foot-eloise.webp");
    expect(imageCreation("tshirt", "taxi", "Miora", "#ffffff")).toBe("/creations/tshirt-taxi-miora.webp");
  });

  it("ignore le prénom d'une création qui n'en écrit pas", () => {
    expect(imageCreation("tshirt", "dada", "Miora")).toBe("/creations/tshirt-dada.webp");
    expect(imageCreation(null, "ecusson", "Miora")).toBe("/creations/ecusson.webp");
  });
});

describe("images fabriquées", () => {
  it("ne propose une image que pour le prénom écrit exactement ainsi", () => {
    expect(imageFabriquee("casquette", "royal", "Miora", "#FFC933")).toBe("/creations/casquette-royal-miora-ffc933.webp");
    expect(imageFabriquee("casquette", "royal", "miora", "#FFC933")).toBeNull();
    expect(imageFabriquee("casquette", "royal", "Miora")).toBeNull();
    expect(imageFabriquee("tshirt", "dada", "Voahirana")).toBe("/creations/tshirt-dada.webp");
  });

  it("donne les images d'une création par prénom", () => {
    expect(Object.keys(imagesParNom("gourde", "debout2", "#FFD0E4")).sort()).toEqual(["Miora", "Zoky"]);
  });

  it("chaque image de la liste a son propre fichier", () => {
    const noms = IMAGES_CREATIONS.map((i) => imageCreation(i.objet, i.creation, i.nom, i.couleur));
    expect(new Set(noms).size).toBe(noms.length);
  });

  it.each(IMAGES_CREATIONS.map((i) => [imageCreation(i.objet, i.creation, i.nom, i.couleur), i.objet] as const))(
    "%s existe, aux dimensions annoncées (sinon : node scripts/creations.mjs)",
    (image, objet: CleObjet | null) => {
      expect(tailleWebp(path.join(PUBLIC, image))).toEqual(dimensionsCreation(objet));
    },
  );

  it("cite des créations qui existent, avec un prénom quand elles en écrivent un", () => {
    for (const { creation, nom } of IMAGES_CREATIONS) expect(Boolean(nom)).toBe(afficheUnNom(CREATIONS[creation as CleCreation]));
  });
});
