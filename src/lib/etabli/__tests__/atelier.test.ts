import { describe, expect, it } from "vitest";
import { lireCreation } from "@/lib/creations/format";
import { CREATIONS, type Calque, type CalqueTexte } from "@/lib/creations/creations";
import type { Boite } from "@/lib/creations/moteur";
import { UNIVERS } from "@/lib/creations/univers";
import { alerte, couleurDe, demarrer, encreDuFond, estBrode, garnie, ideesPour, quantiteMax, reduire, relireEtat, reprendreCreation, soucis, tailleDe, universPour, versCreation, vueAdaptee, type Action, type Contexte, type Etat, type Mesurer } from "../atelier";
import type { ProduitEtabli } from "../produit";
import { sortDuRond } from "../rond";

const jours = { minDays: 1, maxDays: 1 };
const BRODERIE = { cents: 500000, minDays: 2, maxDays: 3, areaCm2: 100, colors: 3, areaCents: 200000, colorCents: 100000 };
const produit = (plus: Partial<ProduitEtabli> & Pick<ProduitEtabli, "id" | "objet">): ProduitEtabli => ({
  slug: plus.id, nom: plus.id, priceCents: 2_500_000, stock: 20, couleurs: ["blanc", "lilas", "vert"], tailles: [], cases: [], surfaces: [], texteMax: 24, photos: true, photoCents: 200000,
  techniques: { impression: { cents: 500000, ...jours }, broderie: null, tressage: null }, ...plus,
});
const cases = (tailles: string[], stock = 20) => tailles.map((label) => ({ id: `v-${label}`, label, color: "", stock }));
const tshirt = produit({
  id: "tshirt", objet: "tshirt", tailles: ["S", "M", "XL"], cases: [...cases(["S", "M"]), { id: "v-XL", label: "XL", color: "", stock: 0 }],
  surfaces: [{ label: "S", widthMm: 280, heightMm: 383 }, { label: "M", widthMm: 300, heightMm: 410 }, { label: "XL", widthMm: 340, heightMm: 464 }],
  techniques: { impression: { cents: 500000, ...jours }, broderie: BRODERIE, tressage: { cents: 500000, ...jours } },
});
const casquette = produit({ id: "casquette", objet: "casquette", surfaces: [{ label: "", widthMm: 110, heightMm: 67 }], texteMax: 16, techniques: { ...tshirt.techniques, tressage: null } });
const tasse = produit({ id: "tasse", objet: "tasse", couleurs: ["blanc"], stock: 3 });
const ctx: Contexte = { produits: [tshirt, casquette, tasse], prenom: "Prénom", exemple: "Votre texte" };

const jouer = (etat: Etat, ...actions: Action[]) => actions.reduce((e, a) => reduire(e, a, ctx), etat);
const depart = (id = "tshirt", plus: { perso?: string; idee?: string; couleur?: string } = {}) => demarrer(ctx, id, plus);
const mots = (e: Etat, face: "devant" | "dos" = "devant") => e.dessin.faces[face].flatMap((c) => (c.type === "texte" ? [c.texte] : []));
const choisi = (e: Etat) => e.dessin.faces[e.face].find((c) => c.id === e.choisi)!;

// Une lettre fait la moitié du corps en largeur, et les capitales 0,7 du corps.
const mesurer: Mesurer = (c, L, H): Boite => {
  if (c.type !== "texte") return { cx: (L * c.x) / 100, cy: (H * c.y) / 100, largeur: (L * c.taille) / 100, hauteur: (L * c.taille) / 100, rotation: 0 };
  const corps = Math.min((H * c.taille) / 100, (L * (c.largeurMax ?? 98)) / 100 / (0.5 * Math.max(1, c.texte.length)));
  return { cx: (L * c.x) / 100, cy: (H * c.y) / 100, largeur: 0.5 * c.texte.length * corps, hauteur: corps * 0.7, rotation: c.rotation ?? 0, corps };
};

describe("ouverture", () => {
  it("commence par les idées, sans rien sur l'objet", () => {
    const e = depart();
    expect(e).toMatchObject({ onglet: "idees", face: "devant", mode: "modifier", choisi: null });
    expect(garnie(e, ctx)).toBe(false);
    expect(couleurDe(e, ctx)).toBe("blanc");
  });

  it("pose le prénom du lien, coupé à la longueur permise, ou l'idée demandée", () => {
    expect(mots(depart("tshirt", { perso: "Miora" }))).toEqual(["Miora"]);
    expect(mots(depart("casquette", { perso: "Marie-Antoinette de Tana" }))).toEqual(["Marie-Antoinette"]);
    expect(mots(depart("tshirt", { perso: "Hery", idee: "taxi" }))).toEqual(["Direction la plage", "Hery"]);
    expect(depart("tshirt", { idee: "toString" }).dessin.faces.devant).toEqual([]);
  });

  it("une idée à photo d'exemple n'est jamais posée : l'onglet Photo s'ouvre, avec le prénom", () => {
    const e = depart("tshirt", { perso: "Hery", idee: "photo" });
    expect(mots(e)).toEqual(["Hery"]);
    expect(e.onglet).toBe("photo");
    expect(depart("tshirt", { idee: "photo" })).toMatchObject({ onglet: "photo", choisi: null });
    const sansPhoto = { ...ctx, produits: [{ ...tasse, photos: false }] };
    expect(demarrer(sansPhoto, "tasse", { idee: "photo" }).onglet).toBe("idees");
  });

  it("prend la couleur du lien, avec ou sans idée, et l'annuler ne la reprend pas", () => {
    expect(couleurDe(depart("tshirt", { couleur: "lilas" }), ctx)).toBe("lilas");
    const e = depart("tshirt", { perso: "Hery", idee: "taxi", couleur: "lilas" });
    expect(couleurDe(e, ctx)).toBe("lilas");
    expect(e.passe).toEqual([]);
    // Elle passe avant la couleur pour laquelle l'idée a été pensée, et l'encre se règle sur elle.
    const orchidee = depart("tshirt", { idee: "orchidee", couleur: "blanc" });
    expect(couleurDe(orchidee, ctx)).toBe("blanc");
    expect(orchidee.dessin.faces.devant.at(-1)).toMatchObject({ couleur: "#111111" });
  });

  it("ignore une couleur inconnue, que le produit ne propose pas, ou épuisée", () => {
    for (const couleur of ["bordeaux", "fuchsia", "toString", "#ff0000", ""]) expect(depart("tshirt", { couleur }).dessin.couleur, couleur).toBe("");
    const suivi = { ...ctx, produits: [{ ...tasse, couleurs: ["blanc" as const, "vert" as const], cases: [{ id: "a", label: "", color: "blanc", stock: 2 }, { id: "b", label: "", color: "vert", stock: 0 }] }] };
    expect(demarrer(suivi, "tasse", { couleur: "vert" }).dessin.couleur).toBe("");
  });

  it("pose une création dessinée pour l'objet exactement comme sur son image", () => {
    const sansMesure = { ...ctx, produits: [{ ...casquette, surfaces: [] }] };
    const place = (e: Etat) => e.dessin.faces.devant.map(({ x, y, taille }) => [x, y, taille]);
    expect(place(demarrer(sansMesure, "casquette", { perso: "Miora", idee: "royal" }))).toEqual(CREATIONS.royal.calques.map(({ x, y, taille }) => [x, y, taille]));
    // Une idée pensée pour un autre objet garde ses proportions.
    expect(place(demarrer(sansMesure, "casquette", { perso: "Miora", idee: "gateau" }))).not.toEqual(CREATIONS.gateau.calques.map(({ x, y, taille }) => [x, y, taille]));
  });

  it("garde les couleurs d'un dessin montré ainsi en boutique, et ne les signale pas", () => {
    const coussin = { ...ctx, produits: [produit({ id: "coussin", objet: "coussin", couleurs: ["blanc", "jaune"] })] };
    const e = demarrer(coussin, "coussin", { idee: "tiako", couleur: "jaune" });
    expect(e.dessin.faces.devant.map((c) => c.type === "texte" && c.couleur)).toEqual(CREATIONS.tiako.calques.map((c) => c.couleur));
    expect(soucis(e, coussin, mesurer)).toEqual([]);
    // Sur un objet que la boutique ne montre pas, le même rose se perd.
    const sac = { ...ctx, produits: [produit({ id: "sac", objet: "tote", couleurs: ["blanc", "jaune"] })] };
    expect(demarrer(sac, "sac", { idee: "tiako", couleur: "jaune" }).dessin.faces.devant[0]).toMatchObject({ couleur: "#111111" });
  });
});

describe("encre du cadre vide", () => {
  it("passe au blanc sur un objet noir", () => {
    const mug = { ...ctx, produits: [produit({ id: "mug", objet: "tasse", couleurs: ["noir"] })] };
    expect(encreDuFond(demarrer(mug, "mug", {}), mug)).not.toBe(encreDuFond(depart(), ctx));
  });
});

describe("calques", () => {
  it("ajoute un texte d'exemple, l'écrit, et n'annule qu'une fois par champ", () => {
    let e = jouer(depart(), { type: "ajouterTexte" });
    expect(e).toMatchObject({ onglet: "texte" });
    expect(choisi(e)).toMatchObject({ texte: "Votre texte", exemple: true });
    e = jouer(e, { type: "ecrire", texte: "B" }, { type: "ecrire", texte: "Bao" });
    expect(choisi(e)).toMatchObject({ texte: "Bao" });
    expect(choisi(e)).not.toHaveProperty("exemple", true);
    e = jouer(e, { type: "annuler" });
    expect(mots(e)).toEqual(["Votre texte"]);
    expect(jouer(e, { type: "annuler" }).dessin.faces.devant).toEqual([]);
  });

  it("coupe un texte à la longueur du produit, sans casser une lettre composée", () => {
    const e = jouer(depart("casquette"), { type: "ajouterTexte" }, { type: "ecrire", texte: "abcdefghijklmnoé́👩‍👧Z" });
    expect((choisi(e) as CalqueTexte).texte).toBe("abcdefghijklmnoé́");
  });

  it("garde une pile de quarante pas, un seul par geste", () => {
    let e = jouer(depart(), { type: "ajouterForme", forme: "coeur" });
    for (let i = 0; i < 60; i++) e = jouer(e, { type: "modifier", valeurs: { x: i }, geste: "glisser" });
    expect(e.passe).toHaveLength(2);
    e = jouer(e, { type: "finGeste" });
    for (let i = 0; i < 60; i++) e = jouer(e, { type: "modifier", valeurs: { taille: 10 + i } });
    expect(e.passe).toHaveLength(40);
  });

  it("choisit, copie, passe devant et retire", () => {
    let e = jouer(depart(), { type: "ajouterForme", forme: "coeur" }, { type: "ajouterDessin", dessin: "taxi" });
    const [coeur, taxi] = e.dessin.faces.devant;
    e = jouer(e, { type: "choisir", id: coeur.id });
    expect(e.onglet).toBe("forme");
    e = jouer(e, { type: "avancer" });
    expect(e.dessin.faces.devant.map((c) => c.id)).toEqual([taxi.id, coeur.id]);
    e = jouer(e, { type: "copier" });
    expect(e.dessin.faces.devant).toHaveLength(3);
    expect(choisi(e)).toMatchObject({ type: "forme", x: coeur.x + 8 });
    expect(new Set(e.dessin.faces.devant.map((c) => c.id)).size).toBe(3);
    e = jouer(e, { type: "retirer" });
    expect(e.dessin.faces.devant.map((c) => c.id)).toEqual([taxi.id, coeur.id]);
    expect(e.choisi).toBe(coeur.id);
  });

  it("pose un nouveau calque loin des autres, et s'arrête aux limites du serveur", () => {
    let e = jouer(depart(), { type: "ajouterForme", forme: "coeur" }, { type: "ajouterForme", forme: "etoile" });
    const [a, b] = e.dessin.faces.devant;
    expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(25);
    for (let i = 0; i < 9; i++) e = jouer(e, { type: "ajouterTexte" });
    expect(mots(e)).toHaveLength(5);
    for (let i = 0; i < 40; i++) e = jouer(e, { type: "ajouterForme", forme: "coeur" });
    expect(e.dessin.faces.devant).toHaveLength(20);
  });

  it("retire un texte laissé vide quand on quitte le champ", () => {
    const e = jouer(depart(), { type: "ajouterForme", forme: "coeur" }, { type: "ajouterTexte" }, { type: "ecrire", texte: " " }, { type: "finEcriture" });
    expect(e.dessin.faces.devant).toHaveLength(1);
    expect(e.onglet).toBe("forme");
  });

  it("remplace la photo choisie sans perdre sa place, et sait défaire « Sans le fond »", () => {
    const photo = { source: "perso-a", pixels: [800, 600] as [number, number] };
    let e = jouer(depart(), { type: "poserPhoto", photo }, { type: "modifier", valeurs: { x: 20 } }, { type: "poserPhoto", photo: { ...photo, source: "perso-b" } });
    expect(e.dessin.faces.devant).toHaveLength(1);
    expect(choisi(e)).toMatchObject({ source: "perso-b", x: 20, decoupe: "cercle" });
    e = jouer(e, { type: "detourer", id: e.choisi!, de: "perso-b", photo: { source: "perso-c", pixels: [500, 600] } });
    expect(choisi(e)).toMatchObject({ source: "perso-c", decoupe: "libre", pixels: [500, 600] });
    e = jouer(e, { type: "decouper", decoupe: "coeur" });
    expect(choisi(e)).toMatchObject({ source: "perso-b", decoupe: "coeur", pixels: [800, 600] });
    e = jouer(e, { type: "decouper", decoupe: "libre" });
    expect(choisi(e)).toMatchObject({ source: "perso-c", decoupe: "libre" });
  });
});

describe("prénom et idées", () => {
  it("un prénom suit « C'est pour qui ? » tant qu'on ne l'a pas réécrit", () => {
    let e = jouer(depart(), { type: "idee", idee: "taxi" });
    expect(mots(e)).toEqual(["Direction la plage", "Prénom"]);
    e = jouer(e, { type: "prenom", prenom: "Mio" }, { type: "prenom", prenom: "Miora" });
    expect(mots(e)).toEqual(["Direction la plage", "Miora"]);
    e = jouer(e, { type: "choisir", id: e.dessin.faces.devant[2].id }, { type: "ecrire", texte: "M@x" }, { type: "prenom", prenom: "Hery" });
    expect(mots(e)).toEqual(["Direction la plage", "M@x"]);
  });

  it("remplace la face entière, technique et tressage compris", () => {
    let e = jouer(depart(), { type: "ajouterForme", forme: "coeur" }, { type: "idee", idee: "royal" });
    expect(e.dessin.faces.devant.map((c) => c.type)).toEqual(["texte", "dessin"]);
    expect(estBrode(e, ctx)).toBe(true);
    e = jouer(e, { type: "idee", idee: "tresse" });
    expect(versCreation(e, ctx)).toMatchObject({ tressage: "rose", devant: { broderie: false } });
  });

  it("ne montre que ce que le produit accepte, jamais une photo d'exemple", () => {
    expect(ideesPour(tshirt)).toEqual(expect.arrayContaining(["dada", "royal", "mariage", "tresse"]));
    expect(ideesPour(tshirt)).not.toContain("photo");
    expect(ideesPour(tasse)).not.toContain("royal");
    expect(ideesPour(tasse)).not.toContain("tresse");
    expect(ideesPour(casquette)).not.toContain("mariage");
    expect(ideesPour(produit({ id: "x", objet: "tasse", texteMax: 0 }))).toEqual([]);
  });

  it("des lettres blanches passent au noir sur un objet blanc, ou l'objet prend la couleur de l'idée", () => {
    expect(couleurDe(jouer(depart(), { type: "idee", idee: "orchidee" }), ctx)).toBe("vert");
    const e = jouer(depart("tasse"), { type: "idee", idee: "orchidee" });
    expect(e.dessin.faces.devant.map((c) => "couleur" in c && c.couleur)).toEqual([false, "#111111"]);
  });
});

describe("encre d'une idée sur la matière", () => {
  const encres = (idee: string) => depart("tshirt", { idee }).dessin.faces.devant.flatMap((c) => (c.type === "texte" ? [c.couleur.toUpperCase()] : []));

  it("garde des lettres claires que leur contour rend lisibles, comme sur la vignette", () => {
    expect(encres("joueur")).toEqual(["#FFFFFF", "#FFFFFF", "#7A5CF0", "#FFFFFF"]);
  });

  it("remplace des lettres claires sans contour, qui se fondraient dans l'objet", () => {
    expect(encres("orchidee")).not.toContain("#FFFFFF");
  });
});

describe("faces et techniques", () => {
  it("copie le devant au dos, avec de nouveaux calques", () => {
    let e = jouer(depart(), { type: "idee", idee: "dada" }, { type: "face", face: "dos" });
    expect(e.onglet).toBe("idees");
    e = jouer(e, { type: "copierDevant" });
    expect(mots(e, "dos")).toEqual(["DADA", "COOL", "depuis 1978", "Antananarivo"]);
    expect(e.dessin.faces.dos[0].id).not.toBe(e.dessin.faces.devant[0].id);
  });

  it("brodé vaut pour les deux faces", () => {
    const e = jouer(depart(), { type: "idee", idee: "dada" }, { type: "face", face: "dos" }, { type: "copierDevant" }, { type: "broder", brode: true });
    expect(versCreation(e, ctx)).toMatchObject({ devant: { broderie: true }, dos: { broderie: true } });
  });
});

describe("changer d'objet", () => {
  const avecDos = () => jouer(depart(), { type: "idee", idee: "dada" }, { type: "face", face: "dos" }, { type: "idee", idee: "taxi" });

  it("garde les proportions du dessin et revient sans perte", () => {
    const avant = jouer(depart(), { type: "taille", taille: "M" }, { type: "idee", idee: "zebu" });
    const chez = jouer(avant, { type: "objet", produitId: "casquette" });
    // Un dessin carré garde sa place par rapport au texte : même rapport entre corps et largeur, en millimètres.
    const rapport = (e: Etat, L: number, H: number) => (e.dessin.faces.devant[1].taille * H) / (e.dessin.faces.devant[0].taille * L);
    expect(rapport(chez, 110, 67)).toBeCloseTo(rapport(avant, 300, 410), 5);
    const retour = jouer(chez, { type: "objet", produitId: "tshirt" });
    retour.dessin.faces.devant.forEach((c, i) => expect(c.taille).toBeCloseTo(avant.dessin.faces.devant[i].taille, 8));
    expect(tailleDe(retour, ctx)).toBe("M");
  });

  it("demande quoi faire du dos, le garde de côté et le rend", () => {
    let e = jouer(avecDos(), { type: "objet", produitId: "casquette" });
    expect(e.dessin.perdu).toBe("tshirt");
    expect(e.face).toBe("devant");
    expect(versCreation(e, ctx).dos.calques).toEqual([]);
    e = jouer(e, { type: "garderDevant" });
    expect(e.dessin.perdu).toBeNull();
    expect(mots(e)).toEqual(["DADA", "COOL", "depuis 1978", "Antananarivo"]);
    e = jouer(e, { type: "objet", produitId: "tshirt" });
    expect(mots(e, "dos")).toEqual(["Direction la plage", "Prénom"]);
  });

  it("met le dos devant, ou revient à l'objet d'avant", () => {
    const e = jouer(avecDos(), { type: "objet", produitId: "casquette" });
    const echange = jouer(e, { type: "dosDevant" });
    expect(mots(echange)).toEqual(["Direction la plage", "Prénom"]);
    expect(echange.dessin.faces.dos).toEqual([]);
    const retour = jouer(e, { type: "objet", produitId: "tshirt" });
    expect(retour.dessin.perdu).toBeNull();
    expect(mots(retour, "dos")).toEqual(["Direction la plage", "Prénom"]);
  });

  it("brodé devient imprimé là où ça ne se brode pas, puis revient ; la couleur et la taille aussi", () => {
    let e = jouer(depart(), { type: "idee", idee: "dada" }, { type: "broder", brode: true }, { type: "couleur", couleur: "lilas" }, { type: "objet", produitId: "tasse" });
    expect(estBrode(e, ctx)).toBe(false);
    expect(couleurDe(e, ctx)).toBe("blanc");
    e = jouer(e, { type: "objet", produitId: "tshirt" });
    expect(estBrode(e, ctx)).toBe(true);
    expect(couleurDe(e, ctx)).toBe("lilas");
  });

  it("annuler revient aussi à l'objet d'avant", () => {
    const e = jouer(depart(), { type: "objet", produitId: "tasse" }, { type: "annuler" });
    expect(e.dessin.produitId).toBe("tshirt");
  });

  it("montre le devant sur un autre objet sans rien changer", () => {
    const e = jouer(depart(), { type: "idee", idee: "zebu" });
    const vue = vueAdaptee(e, ctx, casquette);
    expect(vue.calques).toHaveLength(2);
    expect(vue.calques[0].taille).not.toBe(e.dessin.faces.devant[0].taille);
    expect(vue.calques[0]).not.toHaveProperty("id");
  });
});

describe("taille, quantité, suite", () => {
  it("réclame la taille avant la relecture, refuse une taille épuisée", () => {
    let e = jouer(depart(), { type: "idee", idee: "dada" }, { type: "suite" });
    expect(e).toMatchObject({ onglet: "taille", manque: true, mode: "modifier" });
    e = jouer(e, { type: "taille", taille: "XL" }, { type: "suite" });
    expect(e.mode).toBe("modifier");
    e = jouer(e, { type: "taille", taille: "S" }, { type: "suite" });
    expect(e).toMatchObject({ mode: "relire", manque: false });
  });

  it("borne la quantité à dix et au stock", () => {
    const beaucoup = (id: string) => Array.from({ length: 15 }).reduce<Etat>((e) => jouer(e, { type: "quantite", pas: 1 }), depart(id));
    expect(beaucoup("tshirt").quantite).toBe(10);
    expect(beaucoup("tasse").quantite).toBe(3);
    expect(quantiteMax(jouer(beaucoup("tshirt"), { type: "objet", produitId: "tasse" }), ctx)).toBe(3);
    expect(jouer(beaucoup("tshirt"), { type: "objet", produitId: "tasse" }).quantite).toBe(3);
  });

  it("ne relit pas un dessin vide, ni un objet dont la face reste à choisir", () => {
    expect(jouer(depart("tasse"), { type: "suite" }).mode).toBe("modifier");
    const e = jouer(depart(), { type: "face", face: "dos" }, { type: "idee", idee: "dada" }, { type: "objet", produitId: "casquette" }, { type: "suite" });
    expect(e).toMatchObject({ mode: "modifier", onglet: "objet" });
  });
});

describe("alertes", () => {
  const cles = (e: Etat) => { const a = alerte(e, ctx, choisi(e), mesurer); return a && [a.cle, ...a.remedes.map((r) => r.cle)]; };
  const texte = (id: string, mot: string, valeurs = {}) => jouer(depart(id), { type: "ajouterTexte" }, { type: "ecrire", texte: mot }, { type: "modifier", valeurs: { couleur: "#111111", ...valeurs } });

  it("photo trop petite : dit la largeur nette et réduit juste assez", () => {
    let e = jouer(depart(), { type: "taille", taille: "M" }, { type: "poserPhoto", photo: { source: "perso-a", pixels: [480, 480] } }, { type: "modifier", valeurs: { taille: 78 } });
    const a = alerte(e, ctx, choisi(e), mesurer)!;
    expect(a).toMatchObject({ cle: "photoPetite", valeurs: { px: 480, net: 8, voulu: 23 } });
    e = jouer(e, a.remedes[0].action!);
    expect(alerte(e, ctx, choisi(e), mesurer)).toBeNull();
  });

  it("lettres trop petites, texte trop long, avec leurs remèdes", () => {
    expect(cles(texte("casquette", "Bonjour", { taille: 5 }))).toEqual(["lettresPetites", "agrandir"]);
    const agrandi = texte("casquette", "Bonjour", { taille: 5 });
    expect(cles(jouer(agrandi, alerte(agrandi, ctx, choisi(agrandi), mesurer)!.remedes[0].action!))).toBeNull();
    // 110 mm pour seize lettres : 13 mm de corps imprimé passent, pas 98 % de 40 mm.
    const long = jouer(texte("casquette", "Joyeux anniv Bao", { largeurMax: 60, taille: 30 }), { type: "broder", brode: true });
    expect(cles(long)).toEqual(["texteLong", "deuxLignes", "imprimer"]);
    const coupe = jouer(long, alerte(long, ctx, choisi(long), mesurer)!.remedes[0].action!);
    expect(mots(coupe)).toEqual(["Joyeux", "anniv Bao"]);
  });

  it("sans surface mesurée, aucune alerte en millimètres", () => {
    expect(cles(texte("tasse", "Bonjour", { taille: 2 }))).toBeNull();
    const e = jouer(depart("tasse"), { type: "poserPhoto", photo: { source: "perso-a", pixels: [100, 100] } });
    expect(cles(e)).toBeNull();
  });

  it("texte qui dépasse, encre de la couleur de l'objet, tressage derrière les lettres", () => {
    expect(cles(texte("tshirt", "Bonjour", { x: 100 }))).toEqual(["depasse", "recentrer"]);
    expect(cles(texte("tshirt", "Bonjour", { couleur: "#ffffff" }))).toEqual(["illisible", "enNoir"]);
    const tresse = jouer(texte("tshirt", "Bonjour"), { type: "tressage", tressage: "rose" });
    expect(cles(tresse)).toEqual(["surTressage", "cerner"]);
    expect(cles(jouer(tresse, alerte(tresse, ctx, choisi(tresse), mesurer)!.remedes[0].action!))).toBeNull();
  });

  it("une forme sous le texte le rend lisible", () => {
    const e = jouer(depart(), { type: "ajouterForme", forme: "coeur" }, { type: "modifier", valeurs: { taille: 90, x: 50, y: 50 } }, { type: "ajouterTexte" }, { type: "ecrire", texte: "Tiako" }, { type: "modifier", valeurs: { couleur: "#ffffff", x: 50, y: 50 } });
    expect(cles(e)).toBeNull();
  });

  it("une photo reste imprimée sur un objet brodé : simple information", () => {
    const e = jouer(depart(), { type: "poserPhoto", photo: { source: "perso-a", pixels: [4000, 4000] } }, { type: "broder", brode: true });
    expect(alerte(e, ctx, choisi(e), mesurer)).toMatchObject({ cle: "photoImprimee", douce: true });
    expect(soucis(e, ctx, mesurer)).toEqual([]);
  });

  it("la relecture signale les textes en attente et ce que l'objet refuse", () => {
    const e = jouer(depart(), { type: "idee", idee: "taxi" }, { type: "ajouterTexte" });
    expect(soucis(e, ctx, mesurer).map((s) => [s.alerte.cle, s.alerte.bloquante ?? false])).toEqual([["prenom", false], ["exemple", false]]);
    const long = jouer(depart(), { type: "idee", idee: "mariage" }, { type: "objet", produitId: "casquette" });
    expect(soucis(long, ctx, mesurer)).toContainEqual(expect.objectContaining({ alerte: expect.objectContaining({ cle: "tropDeSignes", bloquante: true }) }));
  });
});

describe("sur un objet rond", () => {
  const badge = produit({ id: "badge", objet: "badge", couleurs: ["blanc"], surfaces: [{ label: "", widthMm: 50, heightMm: 50 }] });
  const sousVerre = produit({ id: "sousVerre", objet: "sousVerre", couleurs: ["blanc"] });
  const c: Contexte = { ...ctx, produits: [tshirt, casquette, tasse, badge, sousVerre] };
  const joue = (e: Etat, ...actions: Action[]) => actions.reduce((x, a) => reduire(x, a, c), e);
  const sur = (id: string, plus: { perso?: string; idee?: string } = {}) => demarrer(c, id, plus);
  const devant = (e: Etat) => e.dessin.faces.devant;
  const mesure: Mesurer = (x, L, H) => {
    const b = mesurer(x, L, H);
    return x.type === "univers" ? { ...b, hauteur: (b.largeur * UNIVERS[x.design].H) / UNIVERS[x.design].L } : b;
  };
  /** Calques dont un coin sort du rond, sans tolérance. */
  const dehors = (calques: readonly Calque[]) => calques.filter((x) => sortDuRond(mesure(x, 100, 100), 100, 100, 0));
  const PHOTO = { source: "perso-a", pixels: [1200, 900] as [number, number] };

  it.each(["badge", "sousVerre"])("toutes les idées tiennent entières sur : %s, prénom court ou long", (id) => {
    const idees = ideesPour(c.produits.find((p) => p.id === id)!);
    expect(idees.length).toBeGreaterThan(10);
    for (const perso of ["Bao", "Marie-Angéline"]) {
      for (const idee of [...idees, "nom"]) expect(dehors(devant(sur(id, { perso, idee }))), `${idee} ${perso}`).toEqual([]);
    }
  });

  it("le prénom seul reste grand", () => {
    const [nom] = devant(sur("badge", { perso: "Bao" }));
    expect(nom.taille).toBeGreaterThan(45);
  });

  it("chaque design se pose entier, au milieu", () => {
    for (const design of universPour(badge)) {
      const e = joue(sur("badge", { perso: "Soa" }), { type: "univers", design });
      expect(dehors(devant(e)), design).toEqual([]);
      expect(devant(e)[0]).toMatchObject({ x: 50, y: 50 });
    }
  });

  it("un dessin venu d'un autre objet y tient entier, et le retour est exact", () => {
    for (const idee of ["dada", "taxi", "equipe", "foot"]) {
      const avant = joue(sur("tshirt", { perso: "Miora", idee }), { type: "taille", taille: "M" });
      const rond = joue(avant, { type: "objet", produitId: "badge" });
      expect(dehors(devant(rond)), idee).toEqual([]);
      expect(dehors(vueAdaptee(avant, c, badge).calques), idee).toEqual([]);
      expect(devant(joue(rond, { type: "objet", produitId: "tshirt" }))).toEqual(devant(avant));
    }
  });

  it("dix allers-retours depuis un objet rond n'usent pas le dessin", () => {
    const avant = joue(sur("badge", { perso: "Miora", idee: "maki" }), { type: "poserPhoto", photo: PHOTO });
    let e = avant;
    for (let i = 0; i < 10; i++) e = joue(e, { type: "objet", produitId: "tshirt" }, { type: "objet", produitId: "sousVerre" }, { type: "objet", produitId: "casquette" }, { type: "objet", produitId: "badge" });
    expect(devant(e)).toEqual(devant(avant));
    // Le brouillon garde de quoi revenir.
    const ailleurs = joue(avant, { type: "objet", produitId: "tshirt" });
    const relu = relireEtat(JSON.parse(JSON.stringify({ ...ailleurs, passe: [] })), c)!;
    expect(devant(joue(relu, { type: "objet", produitId: "badge" }))).toEqual(devant(avant));
  });

  it("un dos gardé de côté depuis un objet rond revient à sa taille", () => {
    let e = joue(sur("tshirt"), { type: "face", face: "dos" }, { type: "ajouterForme", forme: "carre" }, { type: "modifier", valeurs: { taille: 100, x: 50, y: 50 } }, { type: "face", face: "devant" }, { type: "ajouterForme", forme: "coeur" });
    // Retouché sur le rond : c'est de là que le dos repart.
    e = joue(e, { type: "objet", produitId: "badge" }, { type: "modifier", valeurs: { x: 52 } });
    const surBadge = e.dessin.faces.dos[0].taille;
    e = joue(e, { type: "garderDevant" }, { type: "objet", produitId: "tshirt" });
    expect(e.dessin.faces.dos[0].taille).toBeCloseTo(surBadge, 5);
  });

  it("une photo le remplit, sous les textes déjà posés ; la suivante remplace la choisie", () => {
    let e = joue(sur("badge"), { type: "poserPhoto", photo: PHOTO });
    expect(choisi(e)).toMatchObject({ type: "photo", decoupe: "cercle", x: 50, y: 50, taille: 107 });
    e = joue(sur("badge", { perso: "Soa", idee: "nom" }), { type: "poserPhoto", photo: PHOTO });
    expect(devant(e).map((x) => x.type)).toEqual(["photo", "texte"]);
    expect(choisi(e)).toMatchObject({ type: "photo", x: 50, y: 50, taille: 107 });
    expect(choisi(joue(sur("tasse"), { type: "poserPhoto", photo: PHOTO }))).toMatchObject({ taille: 64, y: 42 });
  });

  it("textes, formes et dessins ajoutés y tiennent, quel que soit ce qu'on écrit ensuite", () => {
    let e = joue(sur("badge"), { type: "poserPhoto", photo: PHOTO }, { type: "ajouterTexte" }, { type: "ecrire", texte: "Fanomezantsoa Rakoto" }, { type: "ajouterTexte" }, { type: "ecrire", texte: "Fanomezantsoa Rakoto" }, { type: "ajouterTexte" });
    e = joue(e, { type: "ajouterForme", forme: "coeur" }, { type: "ajouterDessin", dessin: "maki" });
    expect(dehors(devant(e).filter((x) => x.type !== "photo"))).toEqual([]);
    expect(new Set(devant(e).map((x) => x.y)).size).toBeGreaterThan(3);
  });

  describe("un texte qui dépasse", () => {
    const texte = (valeurs: object, mot = "Bonjour") => joue(sur("badge"), { type: "ajouterTexte" }, { type: "ecrire", texte: mot }, { type: "modifier", valeurs: { couleur: "#111111", ...valeurs } });
    const juger = (e: Etat) => alerte(e, c, choisi(e), mesure);
    it("un coin hors du rond suffit, même dans son carré", () => {
      expect(juger(texte({}))).toBeNull();
      expect(juger(texte({ x: 70, y: 86, taille: 15 }))).toMatchObject({ cle: "depasse", remedes: [{ cle: "recentrer" }] });
    });
    it("le même texte, au même endroit, ne dépasse pas d'une surface carrée", () => {
      const coussin = produit({ ...badge, id: "coussin", objet: "coussin" });
      const autre: Contexte = { ...c, produits: [coussin] };
      const e = texte({ x: 70, y: 86, taille: 15 });
      const la = { ...e, dessin: { ...e.dessin, produitId: "coussin" } };
      expect(alerte(la, autre, choisi(la), mesure)).toBeNull();
    });
    it.each([
      ["décentré", { x: 95, y: 60, taille: 20 }],
      ["tout en haut", { y: 3, taille: 20 }],
      ["trop grand", { taille: 90, largeurMax: 140 }],
      ["trop grand et tourné", { taille: 60, largeurMax: 130, rotation: 40, x: 60 }],
      ["couché", { taille: 60, largeurMax: 130, rotation: -90, y: 80 }],
    ])("%s : un seul geste fait disparaître l'alerte", (_, valeurs) => {
      const e = texte(valeurs);
      const a = juger(e)!;
      expect(a.cle).toBe("depasse");
      const corrige = joue(e, a.remedes[0].action!);
      expect(juger(corrige)).toBeNull();
      expect(choisi(corrige).x).toBe(50);
    });
    it("sur deux lignes, un texte trop long tient encore dans le rond", () => {
      const petit: Contexte = { ...c, produits: [{ ...badge, surfaces: [{ label: "", widthMm: 32, heightMm: 32 }] }] };
      const e = [{ type: "ajouterTexte" }, { type: "ecrire", texte: "Joyeux anniversaire Bao" }, { type: "modifier", valeurs: { couleur: "#111111", taille: 70 } }].reduce((x, a) => reduire(x, a as Action, petit), demarrer(petit, "badge"));
      const a = alerte(e, petit, choisi(e), mesure)!;
      expect(a).toMatchObject({ cle: "texteLong", remedes: [{ cle: "deuxLignes" }] });
      const coupe = reduire(e, a.remedes[0].action!, petit);
      expect(mots(coupe)).toHaveLength(2);
      expect(dehors(devant(coupe))).toEqual([]);
    });
  });
});

describe("ce qui part à la commande", () => {
  it("jamais un texte d'exemple, vide ou sans prénom ; plus aucune marque", () => {
    const attente = jouer(depart(), { type: "idee", idee: "taxi" }, { type: "ajouterTexte" });
    expect(versCreation(attente, ctx).devant.calques.map((c) => c.type)).toEqual(["dessin", "texte"]);
    const e = jouer(attente, { type: "prenom", prenom: " Miora " });
    const creation = versCreation(e, ctx);
    expect(creation.devant.calques[2]).toEqual({ type: "texte", texte: "Miora", police: "enseigne", couleur: "#1f2547", taille: 13, x: 50, y: 32.6, largeurMax: 58 });
    const lue = lireCreation(creation, tshirt);
    expect(lue).toEqual({ ok: true, creation });
  });

  it("une photo détourée part seule, sous son nom de fichier", () => {
    const nom = (n: number) => `perso-0a1b2c3d-1111-4222-8333-44445555666${n}.png`;
    let e = jouer(depart(), { type: "poserPhoto", photo: { source: nom(1), pixels: [800, 600] } });
    e = jouer(e, { type: "detourer", id: e.choisi!, de: nom(1), photo: { source: nom(2), pixels: [500, 600] } });
    const creation = versCreation(e, ctx);
    expect(creation.devant.calques).toEqual([{ type: "photo", source: nom(2), decoupe: "libre", taille: 64, x: 50, y: 42 }]);
    expect(lireCreation(creation, tshirt).ok).toBe(true);
  });
});

describe("reprise d'une création du panier", () => {
  it("rend la même création, sa taille et sa quantité", () => {
    const e = reduire(depart("tshirt", { idee: "taxi", perso: "Miora" }), { type: "face", face: "dos" }, ctx);
    const creation = versCreation(reduire(e, { type: "ajouterForme", forme: "coeur" }, ctx), ctx);
    const repris = reprendreCreation(ctx, "tshirt", { creation, taille: "M", quantite: 3 }, {});
    expect(versCreation(repris, ctx)).toEqual(creation);
    expect(repris).toMatchObject({ taille: "M", quantite: 3, face: "devant" });
    expect(relireEtat(JSON.parse(JSON.stringify(repris)), ctx)).not.toBeNull();
  });
});

describe("brouillon", () => {
  it("se relit à l'identique, et une donnée étrangère est ignorée", () => {
    const e = jouer(depart(), { type: "idee", idee: "taxi" }, { type: "taille", taille: "M" });
    const relu = relireEtat(JSON.parse(JSON.stringify({ ...e, passe: [] })), ctx)!;
    expect(relu.dessin).toEqual(e.dessin);
    for (const faux of [null, 3, {}, { dessin: {} }, { ...e, dessin: { ...e.dessin, produitId: "autre" } }, { ...e, dessin: { ...e.dessin, faces: { devant: [{ type: "texte" }], dos: [] } } }]) expect(relireEtat(faux, ctx)).toBeNull();
  });
});

describe("designs « univers »", () => {
  const TEXTES = { heroine: ["PRÉNOM", "LA LAME DU TONNERRE"] };
  const pose = (e: Etat, face: "devant" | "dos" = "devant") => {
    const c = e.dessin.faces[face].find((x) => x.type === "univers");
    if (c?.type !== "univers") throw new Error("aucun design posé");
    return c;
  };
  const heroine = (e = depart()) => jouer(e, { type: "univers", design: "anime-heroine" });

  it("se pose à la place du dessin de la face, reste dans les idées, et attend le prénom", () => {
    const e = heroine(jouer(depart(), { type: "ajouterForme", forme: "coeur" }));
    expect(e.dessin.faces.devant).toHaveLength(1);
    expect(pose(e)).toMatchObject({ design: "anime-heroine", textes: TEXTES.heroine, suit: "@" });
    expect(e).toMatchObject({ onglet: "idees", choisi: pose(e).id });
    expect(garnie(e, ctx)).toBe(false);
    expect(soucis(e, ctx, mesurer).map((s) => s.alerte.cle)).toEqual(["prenom"]);
    expect(jouer(e, { type: "suite" })).toMatchObject({ mode: "modifier", choisi: pose(e).id });
    expect(jouer(e, { type: "annuler" }).dessin.faces.devant).toMatchObject([{ type: "forme" }]);
  });

  it("suit « C'est pour qui ? », en capitales si le dessin les veut", () => {
    let e = jouer(heroine(), { type: "prenom", prenom: "Zoé" });
    expect(pose(e).textes).toEqual(["ZOÉ", "LA LAME DU TONNERRE"]);
    expect(garnie(e, ctx)).toBe(true);
    const envoyee = versCreation(e, ctx);
    expect(envoyee.devant.calques).toEqual([{ type: "univers", design: "anime-heroine", textes: ["ZOÉ", "LA LAME DU TONNERRE"], taille: pose(e).taille, x: 50, y: pose(e).y }]);
    expect(lireCreation(envoyee, tshirt)).toMatchObject({ ok: true, creation: envoyee });
    e = jouer(e, { type: "univers", design: "roman-kraken" });
    expect(pose(e).textes).toEqual(["CAPITAINE ZOÉ"]);
  });

  it("change un texte, qui ne suit plus le prénom si c'est le premier", () => {
    let e = jouer(heroine(), { type: "prenom", prenom: "Soa" }, { type: "ecrireUnivers", rang: 1, texte: "la " }, { type: "ecrireUnivers", rang: 1, texte: "la nuit" });
    expect(pose(e).textes).toEqual(["SOA", "LA NUIT"]);
    expect(pose(jouer(e, { type: "annuler" })).textes).toEqual(["SOA", "LA LAME DU TONNERRE"]);
    e = jouer(e, { type: "ecrireUnivers", rang: 0, texte: "Sorelle" }, { type: "prenom", prenom: "Bao" });
    expect(pose(e)).toMatchObject({ textes: ["SORELLE", "LA NUIT"] });
    expect(jouer(e, { type: "ecrireUnivers", rang: 1, texte: "" }).dessin.faces.devant).toHaveLength(1);
    expect(versCreation(jouer(e, { type: "ecrireUnivers", rang: 0, texte: " " }), ctx).devant.calques).toEqual([]);
    expect(jouer(e, { type: "ecrireUnivers", rang: 7, texte: "x" })).toBe(e);
  });

  it("coupe un texte à la limite du dessin et du produit", () => {
    const e = jouer(heroine(), { type: "ecrireUnivers", rang: 0, texte: "abcdefghijklmnopqrstuvwxyz" });
    expect(pose(e).textes[0]).toBe("ABCDEFGHIJKLMNOP");
  });

  it("prend une couleur où il se lit, et prévient si le client en change", () => {
    const deux = produit({ id: "deux", objet: "tshirt", couleurs: ["blanc", "noir"] });
    const c: Contexte = { ...ctx, produits: [deux] };
    let e = reduire(demarrer(c, "deux", { perso: "Miora" }), { type: "univers", design: "manga-regards" }, c);
    expect(couleurDe(e, c)).toBe("noir");
    expect(soucis(e, c, mesurer)).toEqual([]);
    e = reduire(e, { type: "couleur", couleur: "blanc" }, c);
    const [souci] = soucis(e, c, mesurer);
    expect(souci.alerte.cle).toBe("designIllisible");
    expect(couleurDe(reduire(e, souci.alerte.remedes[0].action!, c), c)).toBe("noir");
  });

  it("pose un logo de poitrine côté cœur sur un vêtement, au milieu d'un autre objet", () => {
    const x = (objet: ProduitEtabli["objet"]) => {
      const c: Contexte = { ...ctx, produits: [produit({ id: "un", objet, couleurs: ["noir"] })] };
      return pose(reduire(demarrer(c, "un", { perso: "Miora" }), { type: "univers", design: "societe-polo" }, c)).x;
    };
    expect((["tshirt", "tshirtAmple", "tshirtEnfant", "colRond", "polo"] as const).map(x)).toEqual([76, 76, 76, 76, 76]);
    expect((["bob", "trousse"] as const).map(x)).toEqual([50, 50]);
  });

  it("n'est proposé que là où il s'imprime et se lit", () => {
    const pour = (plus: Partial<ProduitEtabli>) => universPour(produit({ id: "x", objet: "tshirt", ...plus }));
    expect(pour({ couleurs: ["blanc"] })).not.toContain("manga-regards");
    expect(pour({ couleurs: ["blanc"] })).toContain("jeu-versus");
    expect(pour({ couleurs: ["blanc", "noir"] })).toContain("manga-regards");
    expect(pour({ couleurs: ["blanc", "noir"], cases: [{ id: "a", label: "", color: "blanc", stock: 3 }, { id: "b", label: "", color: "noir", stock: 0 }] })).not.toContain("manga-regards");
    expect(pour({ texteMax: 0 })).toEqual([]);
    expect(pour({ techniques: { impression: null, broderie: BRODERIE, tressage: null } })).toEqual([]);
    // Du plus proche de la forme de la zone au plus éloigné.
    const haute = pour({ surfaces: [{ label: "", widthMm: 70, heightMm: 180 }] });
    expect(haute.slice(0, 2)).toEqual(["pays-rio", "ville-tokyo"]);
    expect(pour({ surfaces: [{ label: "", widthMm: 180, heightMm: 60 }] })[0]).not.toBe("pays-rio");
  });

  it("se copie, se déplace, s'agrandit, tourne, change de face et se retire", () => {
    let e = jouer(depart("tshirt", { perso: "Soa" }), { type: "univers", design: "jeu-versus" }, { type: "modifier", valeurs: { x: 40, taille: 60, rotation: 10 } }, { type: "copier" });
    expect(e.dessin.faces.devant).toMatchObject([{ x: 40, taille: 60, rotation: 10 }, { x: 48, textes: ["SOA", "LUNDI"], suit: "@" }]);
    expect(e.onglet).toBe("idees");
    e = jouer(e, { type: "retirer" }, { type: "copierDevant" });
    expect(e.dessin.faces.dos).toMatchObject([{ type: "univers", taille: 60 }]);
    e = jouer(e, { type: "face", face: "dos" });
    expect(e).toMatchObject({ face: "dos", onglet: "idees" });
    expect(pose(e, "dos").taille).toBe(60);
    e = jouer(e, { type: "ajouterTexte" }, { type: "choisir", id: pose(e, "dos").id });
    expect(e.onglet).toBe("idees");
    expect(jouer(e, { type: "onglet", onglet: "texte" }, { type: "onglet", onglet: "idees" }).choisi).toBe(pose(e, "dos").id);
    expect(jouer(e, { type: "corriger", face: "devant", id: pose(e).id })).toMatchObject({ onglet: "idees", face: "devant" });
  });

  it("garde ses proportions d'un objet à l'autre, et prévient là où il ne s'imprime pas", () => {
    const e = jouer(depart("tshirt", { perso: "Soa" }), { type: "univers", design: "jeu-versus" }, { type: "objet", produitId: "tasse" });
    expect(pose(e).taille).toBeLessThanOrEqual(100);
    expect(pose(jouer(e, { type: "objet", produitId: "tshirt" })).taille).toBe(100);
    const brodee = produit({ id: "brodee", objet: "polo", surfaces: [{ label: "", widthMm: 90, heightMm: 90 }], techniques: { impression: null, broderie: BRODERIE, tressage: null } });
    const c = { ...ctx, produits: [tshirt, brodee] };
    const la = reduire(jouer(depart("tshirt", { perso: "Soa" }), { type: "univers", design: "jeu-versus" }), { type: "objet", produitId: "brodee" }, c);
    expect(soucis(la, c, mesurer)[0].alerte).toMatchObject({ cle: "refuse", bloquante: true });
  });

  it("sur un objet brodé, dit seulement qu'il sera imprimé", () => {
    const e = jouer(depart("tshirt", { perso: "Soa" }), { type: "univers", design: "jeu-versus" }, { type: "broder", brode: true });
    expect(alerte(e, ctx, pose(e), mesurer)).toMatchObject({ cle: "designImprime", douce: true });
    expect(soucis(e, ctx, mesurer)).toEqual([]);
  });

  it("revient d'un brouillon et du panier", () => {
    const e = jouer(depart("tshirt", { perso: "Soa" }), { type: "univers", design: "jeu-versus" });
    expect(relireEtat(JSON.parse(JSON.stringify(e)), ctx)?.dessin.faces).toEqual(e.dessin.faces);
    const casse = JSON.parse(JSON.stringify(e));
    casse.dessin.faces.devant[0].design = "disparu";
    expect(relireEtat(casse, ctx)).toBeNull();
    const reprise = reprendreCreation(ctx, "tshirt", { creation: versCreation(e, ctx), taille: "M", quantite: 1 }, {});
    expect(reprise).toMatchObject({ onglet: "idees" });
    expect(versCreation(reprise, ctx)).toEqual(versCreation(e, ctx));
    expect(pose(jouer(reprise, { type: "ecrireUnivers", rang: 0, texte: "Bao" })).textes).toEqual(["BAO", "LUNDI"]);
  });
});
