import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Calque, CalqueForme, CalqueTexte } from "@/lib/creations/creations";
import { DESSINS, FORMES, type CleDessin, type CleForme } from "@/lib/creations/dessins";
import { POLICES, type ClePolice } from "@/lib/creations/polices";
import { chargerGlyphes, glyphesPrets, mesurerFil } from "../fil";

const TOUTES = Object.keys(POLICES) as ClePolice[];
const ROUGE = "#ff0000";
const VERT = "#00ff00";

const forme = (plus: Partial<CalqueForme> = {}): CalqueForme => ({ type: "forme", forme: "losange", couleur: ROUGE, taille: 50, x: 50, y: 50, ...plus });
const texte = (plus: Partial<CalqueTexte> = {}): CalqueTexte => ({ type: "texte", texte: "Tiako", police: "enseigne", couleur: ROUGE, taille: 20, x: 50, y: 50, ...plus });
const cm2 = (...calques: Calque[]) => mesurerFil(calques, 1000, 1000).cm2;
/** Vrai si `a` vaut `b` à une part `ecart` près. */
const proche = (a: number, b: number, ecart = 0.005) => expect(Math.abs(a - b) / b, `${a} au lieu de ${b}`).toBeLessThan(ecart);

// Premier test du fichier : aucune table n'est encore chargée.
describe("sans table de contours", () => {
  it("refuse de mesurer un texte plutôt que de donner un prix faux", () => {
    expect(glyphesPrets(["enseigne"])).toBe(false);
    expect(() => mesurerFil([texte()], 300, 410)).toThrow(/enseigne/);
  });

  it("mesure une forme, qui n'a pas besoin de police", () => {
    expect(cm2(forme())).toBeGreaterThan(0);
  });

  it("chargerGlyphes ne charge que les polices demandées", async () => {
    await chargerGlyphes(["bd"]);
    expect(glyphesPrets(["bd"])).toBe(true);
    expect(glyphesPrets(["bd", "enseigne"])).toBe(false);
  });
});

describe("avec les tables", () => {
  beforeAll(() => chargerGlyphes(TOUTES));

  describe("formes", () => {
    // Losange : diagonales de 84 et 94 dans un carré de 100, soit 3 948 unités² ; à 50 % d'une zone de 1 m, × 25 mm².
    const LOSANGE = (3948 * 25) / 100;

    it("mesure une surface connue", () => proche(cm2(forme()), LOSANGE));

    it("mesure un cercle écrit en arcs", () => proche(cm2(forme({ forme: "cercle" })), (Math.PI * 47 * 47 * 25) / 100));

    it("mesure un carré aux coins arrondis en courbes", () => {
      // 92 × 92, moins quatre coins de 14 × 14 dont une courbe quadratique garde les deux tiers.
      const coins = 4 * 14 * 14 * (1 / 6);
      proche(cm2(forme({ forme: "carre" })), ((92 * 92 - coins) * 25) / 100);
    });

    it("compte une superposition une seule fois", () => {
      expect(cm2(forme(), forme({ couleur: VERT }))).toBe(cm2(forme()));
      expect(cm2(forme({ forme: "cercle" }), forme({ taille: 10 }))).toBe(cm2(forme({ forme: "cercle" })));
    });

    it("additionne deux formes séparées", () => {
      proche(cm2(forme({ taille: 40, x: 25 }), forme({ taille: 40, x: 75 })), 2 * cm2(forme({ taille: 40 })));
    });

    it("rogne à la zone", () => {
      proche(cm2(forme({ x: 0 })), LOSANGE / 2);
      proche(cm2(forme({ x: 100, y: 100 })), LOSANGE / 4);
      expect(cm2(forme({ x: -50 }))).toBe(0);
    });

    it("garde la surface en tournant", () => {
      proche(cm2(forme({ rotation: 30 })), LOSANGE);
      proche(cm2(forme({ rotation: -137.5 })), LOSANGE);
    });

    it("tourne dans le même sens que le canevas", () => {
      // Un éclair coupé par le bord droit : la moitié gardée dépend du sens de rotation.
      const coupe = (rotation: number) => cm2(forme({ forme: "couronne", x: 100, rotation }));
      // Couronne : base large en bas (y = 84), pointes en haut ; à +90°, le bas passe à gauche, dans la zone.
      expect(coupe(90)).toBeGreaterThan(coupe(-90) * 1.2);
    });

    it("ajoute la moitié extérieure d'un contour, aux angles ronds", () => {
      // Aire de Steiner d'un convexe : aire + périmètre × r + π r².
      const perimetre = 4 * Math.sqrt(42 * 42 + 47 * 47);
      const attendu = ((3948 + perimetre * 4 + Math.PI * 16) * 25) / 100;
      proche(cm2(forme({ contour: VERT, epaisseur: 8 })), attendu);
    });

    it("prend 5 d'épaisseur de contour par défaut, comme le moteur", () => {
      expect(cm2(forme({ contour: VERT }))).toBe(cm2(forme({ contour: VERT, epaisseur: 5 })));
    });

    it("garde les proportions d'une zone qui n'est pas carrée", () => {
      // La taille suit la largeur de la zone, pas sa hauteur.
      proche(mesurerFil([forme()], 300, 410).cm2, (3948 * 1.5 * 1.5) / 100, 0.01);
      proche(mesurerFil([forme()], 1000, 600).cm2, LOSANGE);
    });
  });

  it("sait lire tous les tracés du site", () => {
    for (const cle of Object.keys(FORMES) as CleForme[]) expect(cm2(forme({ forme: cle })), cle).toBeGreaterThan(200);
    for (const cle of Object.keys(DESSINS) as CleDessin[]) expect(cm2({ type: "dessin", dessin: cle, taille: 50, x: 50, y: 50 }), cle).toBeGreaterThan(100);
  });

  describe("dessins", () => {
    it("compte chaque teinte d'un dessin, une fois chacune", () => {
      // Taxi : bleu nuit et blanc deux fois, jaune, ciel, rouge, lilas, vert.
      expect(mesurerFil([{ type: "dessin", dessin: "taxi", taille: 70, x: 50, y: 50 }], 300, 400).couleurs).toBe(7);
    });

    it("compte une seule couleur pour un dessin en une teinte", () => {
      expect(mesurerFil([{ type: "dessin", dessin: "taxi", taille: 70, x: 50, y: 50, couleur: VERT }], 300, 400).couleurs).toBe(1);
    });

    it("répète une couche en tournant autour du centre", () => {
      // Ballon : disque de rayon 47, tout le reste est dedans.
      proche(cm2({ type: "dessin", dessin: "ballon", taille: 50, x: 50, y: 50 }), (Math.PI * 47 * 47 * 25) / 100);
      // Orchidée : cinq pétales, donc bien plus qu'un pétale et que son cœur.
      expect(cm2({ type: "dessin", dessin: "orchidee", taille: 50, x: 50, y: 50 })).toBeGreaterThan(700);
    });

    it("applique la matrice d'une couche et laisse vides les trous", () => {
      const harona = cm2({ type: "dessin", dessin: "harona", taille: 50, x: 50, y: 50 });
      expect(harona).toBeGreaterThan(500);
      expect(harona).toBeLessThan(2500);
      // Anneaux de rayons 27 et 19 : sans leurs trous, ils dépasseraient 1 000 cm².
      expect(cm2({ type: "dessin", dessin: "anneaux", taille: 50, x: 50, y: 50 })).toBeLessThan(800);
    });
  });

  describe("textes", () => {
    it("a une table pour chacune des polices, lettres accentuées comprises", () => {
      for (const police of TOUTES) {
        const { cm2: surface } = mesurerFil([texte({ police, texte: "Rasoà 12" })], 300, 410);
        expect(surface, police).toBeGreaterThan(20);
        expect(surface, police).toBeLessThan(600);
        expect(mesurerFil([texte({ police, texte: "é" })], 3000, 4100).cm2, police).toBeGreaterThan(mesurerFil([texte({ police, texte: "e" })], 3000, 4100).cm2);
      }
    });

    it("grandit comme le carré du corps", () => {
      proche(cm2(texte({ taille: 20 })), 4 * cm2(texte({ taille: 10 })), 0.02);
    });

    it("réduit le texte à la largeur maximale", () => {
      const serre = texte({ texte: "Direction la plage", taille: 90, largeurMax: 40 });
      expect(cm2(serre)).toBe(cm2({ ...serre, taille: 200 }));
      proche(cm2({ ...serre, largeurMax: 80 }), 4 * cm2(serre), 0.02);
    });

    it("compte l'approche entre deux lettres dans la largeur", () => {
      // « AV » se resserre, « HH » non : à largeur imposée, les lettres resserrées sont plus grandes.
      const large = (mot: string) => cm2(texte({ police: "affiche", texte: mot, taille: 300, largeurMax: 60 }));
      const separees = (["A", "V"] as const).map((l) => cm2(texte({ police: "affiche", texte: l, taille: 20 })));
      // Sans approche, la surface suivrait la seule somme des chasses : A 694 et V 685 millièmes du corps.
      const sansApproche = ((separees[0] + separees[1]) * (600 / 1.379) ** 2) / 200 ** 2;
      expect(large("AV")).toBeGreaterThan(sansApproche * 1.05);
      expect(large("ÀV")).toBeGreaterThan(sansApproche * 1.05);
    });

    it("donne aux écritures liées leur lettre de fin de mot", () => {
      // Lobster et Pacifico terminent un mot par une lettre plus légère. Surfaces relevées sur le canevas de Chromium
      // (peindreImpression, zone de 300 × 410 mm, corps de 82 mm), en cm².
      const releves = [["festival", "a", 0, 10.57], ["festival", "ana", 0, 31.85], ["festival", "ana", 20, 31.26], ["tropical", "a", 0, 8.35], ["tropical", "ana", 0, 27.14], ["tropical", "ana", 20, 25.71]] as const;
      for (const [police, mot, arc, surface] of releves) proche(mesurerFil([texte({ police, texte: mot, taille: 20, arc })], 3000, 4100).cm2 / 100, surface, 0.015);
    });

    it("mesure la largeur d'un texte couché sur la hauteur de la zone", () => {
      const long = texte({ texte: "Direction la plage", taille: 90 });
      const droit = mesurerFil([long], 300, 600).cm2;
      proche(mesurerFil([{ ...long, rotation: -90 }], 300, 600).cm2, 4 * droit, 0.03);
    });

    it("centre la hauteur visible des lettres sur leur place", () => {
      // Un tiret est tout entier au-dessus de la ligne d'écriture : posé au bord du haut, la moitié doit rester.
      proche(cm2(texte({ texte: "-", taille: 80, y: 0 })), cm2(texte({ texte: "-", taille: 80 })) / 2, 0.03);
      proche(cm2(texte({ texte: "I", taille: 80, x: 0 })), cm2(texte({ texte: "I", taille: 80 })) / 2, 0.03);
    });

    it("pose les lettres d'un arc sans changer leur surface", () => {
      proche(cm2(texte({ texte: "o o o o", arc: 40 })), cm2(texte({ texte: "o o o o" })), 0.02);
    });

    it("courbe vers le haut avec un arc positif", () => {
      // Extrémités plus basses que le milieu : rognées en bas, il reste moins de surface qu'avec l'arc inverse.
      const bas = (arc: number) => cm2(texte({ texte: "I             I", taille: 20, y: 100, arc }));
      expect(bas(60)).toBeLessThan(bas(-60));
    });

    it("épaissit les lettres avec un contour, 14 % du corps par défaut", () => {
      const nu = cm2(texte());
      expect(cm2(texte({ contour: VERT }))).toBeGreaterThan(nu * 1.2);
      expect(cm2(texte({ contour: VERT }))).toBe(cm2(texte({ contour: VERT, epaisseur: 14 })));
      expect(cm2(texte({ contour: VERT, epaisseur: 0 }))).toBe(nu);
    });

    it("prend « @ » pour une lettre comme une autre", () => {
      expect(cm2(texte({ texte: "@" }))).toBeGreaterThan(0);
    });

    it("remplace une lettre accentuée absente par sa lettre de base, et le reste par un pavé", () => {
      expect(cm2(texte({ texte: "ệ" }))).toBe(cm2(texte({ texte: "e" })));
      expect(cm2(texte({ texte: "e\u0301" }))).toBe(cm2(texte({ texte: "é" })));
      // Pavé : 0,6 × 0,7 du corps, ici 200 mm.
      proche(cm2(texte({ texte: "漢" })), (200 * 200 * 0.42) / 100);
      // Sélecteur de variante d'un émoji : aucune place.
      expect(cm2(texte({ texte: "❤\ufe0f" }))).toBe(cm2(texte({ texte: "❤" })));
    });
  });

  describe("couleurs", () => {
    it("compte les teintes distinctes, sans regarder la casse, contours compris", () => {
      const calques: Calque[] = [forme({ couleur: "#FF0000" }), texte({ couleur: "#ff0000", contour: "#FFFFFF" }), forme({ couleur: VERT, contour: "#ffffff" })];
      expect(mesurerFil(calques, 300, 400).couleurs).toBe(3);
    });

    it("ignore les photos", () => {
      expect(mesurerFil([{ type: "photo", source: "perso-x.webp", decoupe: "cercle", taille: 80, x: 50, y: 50, contour: ROUGE }], 300, 400)).toEqual({ cm2: 0, couleurs: 0 });
    });

    it("ignore ce qui ne laisse aucun fil : texte vide, calque hors de la zone", () => {
      expect(mesurerFil([texte({ texte: "  " }), forme({ x: -50, taille: 20 })], 300, 400)).toEqual({ cm2: 0, couleurs: 0 });
    });
  });

  it("rend toujours le même nombre, entier", () => {
    const calques = [forme({ rotation: 17 }), texte({ arc: 35, rotation: -12, contour: VERT })];
    const premier = mesurerFil(calques, 287, 393);
    expect(Number.isInteger(premier.cm2)).toBe(true);
    for (let i = 0; i < 5; i++) expect(mesurerFil(structuredClone(calques), 287, 393)).toEqual(premier);
  });

  it("n'emploie aucune fonction dont le dernier chiffre change d'un navigateur à l'autre", () => {
    const interdites = ["sin", "cos", "tan", "atan2", "acos", "asin", "atan", "hypot", "pow", "exp", "log"] as const;
    const vraies = interdites.map((f) => Math[f]);
    const appelees: string[] = [];
    try {
      interdites.forEach((f) => Object.assign(Math, { [f]: () => (appelees.push(f), NaN) }));
      mesurerFil([forme({ forme: "nuage", rotation: 17 }), texte({ arc: 35, contour: VERT }), { type: "dessin", dessin: "orchidee", taille: 30, x: 50, y: 50 }], 300, 410);
    } finally {
      interdites.forEach((f, i) => Object.assign(Math, { [f]: vraies[i] }));
    }
    expect(appelees).toEqual([]);
  });
});

it("fil-serveur enregistre toutes les tables et rend la même mesure", async () => {
  // Modules neufs : les tables chargées par les tests d'avant cacheraient une police oubliée.
  vi.resetModules();
  const neuf = await import("../fil");
  const serveur = await import("../fil-serveur");
  expect(TOUTES.filter((cle) => !neuf.glyphesPrets([cle]))).toEqual([]);
  expect(serveur.mesurerFil([texte()], 300, 410)).toEqual(mesurerFil([texte()], 300, 410));
});

it("un design « univers » ne se brode pas : il ne compte pas, et ne demande aucune table de lettres", () => {
  expect(mesurerFil([{ type: "univers", design: "manga-regards", textes: ["MIORA", ""], taille: 80, x: 50, y: 50 }], 300, 400)).toEqual({ cm2: 0, couleurs: 0 });
});
