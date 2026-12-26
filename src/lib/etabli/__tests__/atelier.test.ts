import { describe, expect, it } from "vitest";
import { lireCreation } from "@/lib/creations/format";
import type { CalqueTexte } from "@/lib/creations/creations";
import type { Boite } from "@/lib/creations/moteur";
import { alerte, couleurDe, demarrer, encreDuFond, estBrode, garnie, ideesPour, quantiteMax, reduire, relireEtat, reprendreCreation, soucis, tailleDe, versCreation, vueAdaptee, type Action, type Contexte, type Etat, type Mesurer } from "../atelier";
import type { ProduitEtabli } from "../produit";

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
const depart = (id = "tshirt", plus: { perso?: string; idee?: string } = {}) => demarrer(ctx, id, plus);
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
    // Une idée à photo d'exemple n'est jamais posée : le prénom reste.
    expect(mots(depart("tshirt", { perso: "Hery", idee: "photo" }))).toEqual(["Hery"]);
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
