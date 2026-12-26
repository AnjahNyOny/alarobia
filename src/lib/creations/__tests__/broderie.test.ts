import { beforeAll, describe, expect, it } from "vitest";
import { chargerGlyphes, mesurerFil } from "@/lib/etabli/fil";
import { embroideryCents } from "@/lib/techniques";
import { demoAreas } from "../../../../prisma/write-catalog.mjs";
import { prixBroderieCents } from "../broderie";
import { CREATIONS, type Calque, type Creation } from "../creations";
import { IMAGES_CREATIONS } from "../images";
import { OBJETS } from "../objets";
import { PRENOM_DEFAUT } from "../prenom";
import { policesDe } from "../polices";

/** Barème du propriétaire (24/12/2026), valeurs par défaut du schéma. */
const BAREME = { cents: 500_000, areaCm2: 100, colors: 3, areaCents: 200_000, colorCents: 100_000 };

/** Les créations brodées montrées sur le site, une fois chacune : leur prix affiché doit être celui de L'établi. */
const BRODEES = [
  ...new Map(
    IMAGES_CREATIONS.flatMap(({ objet, creation }) => (objet && (CREATIONS[creation] as Creation).broderie ? [[`${objet} ${creation}`, { objet, creation }] as const] : [])),
  ),
];

describe("prix affiché des créations brodées", () => {
  beforeAll(() => chargerGlyphes([...new Set(BRODEES.flatMap(([, { creation }]) => policesDe(CREATIONS[creation])))]));

  it.each(BRODEES)("%s", (_, { objet, creation }) => {
    const { widthMm, heightMm } = demoAreas(OBJETS[objet].modele, objet === "tshirt" ? ["M"] : [])[0];
    const calques: Calque[] = CREATIONS[creation].calques.map((c) => (c.type === "texte" ? { ...c, texte: c.texte.replace("@", PRENOM_DEFAUT) } : c));
    const { cm2, couleurs } = mesurerFil(calques, widthMm, heightMm);
    expect(prixBroderieCents(objet, creation), `${cm2} cm², ${couleurs} couleurs`).toBe(embroideryCents(BAREME, { areaCm2: cm2, colors: couleurs }));
  });
});
