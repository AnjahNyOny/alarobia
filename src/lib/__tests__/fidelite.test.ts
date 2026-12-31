import { describe, expect, it } from "vitest";
import { cadeauxEnVente } from "@/components/gifts/cadeaux";
import { eventailDe, exempleDe, lienExemple } from "@/components/wednesday/exemples";
import { ligneProduit } from "@/test/produit";
import { products } from "../../../prisma/catalog.mjs";
import { demoAreas, productData } from "../../../prisma/write-catalog.mjs";
import { CADEAUX, enVitrine, HEROS, IDEES, produitsParObjet, TECHNIQUES, techniquesMontrees, type ProduitPersonnalisable } from "../home";
import { CREATIONS_BOUTIQUE, OCCASIONS, rangerVitrine } from "../catalogue";
import { cleCouleur } from "../colors";
import { afficheUnNom, CREATIONS, type Creation } from "../creations/creations";
import { lienFiche } from "../creations/lien";
import { TOUS_OBJETS, type CleToutObjet } from "../creations/objets";
import { couleurDe, demarrer, estBrode, tailleDe, tressageDe, versCreation } from "../etabli/atelier";
import { devisServeur } from "../etabli/prix-serveur";
import { produitEtabli } from "../etabli/produit";
import { aProposer, SUGGESTIONS } from "../panier";
import type { Montre } from "../vitrine";

/**
 * La promesse de la boutique : même objet, même couleur, même dessin, même technique et même prix avant et après le clic.
 * On passe par l'adresse du lien, comme un client.
 */

type Donnees = ReturnType<typeof productData>;
const enBase = (change: (p: ProduitPersonnalisable) => Partial<ProduitPersonnalisable>) =>
  products
    .filter((p) => p.custom)
    .map((p, i) => {
      const d = productData(p, "rayon") as Donnees & { variants?: { create: { label: string; stock: number; position: number }[] } };
      const { variants, ...champs } = d;
      const ligne = ligneProduit(d.slug, d.customTemplate!, {
        ...(champs as Partial<ProduitPersonnalisable>),
        createdAt: new Date(2026, 0, 1 + i),
        variants: (variants?.create ?? []).map((v: { label: string; stock: number }) => ({ id: `${d.slug}-${v.label}`, label: v.label, color: "", stock: v.stock })),
      });
      return { ...ligne, ...change(ligne) };
    });

/** Démonstration : surfaces mesurées, broderie vendable, et la casquette suivie par couleur (`seed.mjs`). */
const demonstration = enBase((p) => ({
  printAreas: demoAreas(p.customTemplate, p.variants.map(({ label }: { label: string }) => label)) as ProduitPersonnalisable["printAreas"],
  ...(p.customTemplate === "cap" && { variants: [["blanc", 8], ["jaune", 5], ["rose", 4], ["bleu", 0]].map(([color, stock]) => ({ id: `cap-${color}`, label: "", color: String(color), stock: Number(stock) })) }),
}));
/** En ligne aujourd'hui : rien de mesuré, donc rien de brodé. */
const production = enBase(() => ({ customEmbroidery: false }));
/** Un vendeur qui ne tient que le blanc, sans tressage. */
const toutBlanc = enBase((p) => ({ customEmbroidery: false, customWeaving: false, ...(p.customColors.includes("blanc") && { customColors: "blanc" }) }));

/** `prixCents` : absent là où aucun prix n'est affiché. */
type Montree = Omit<Montre<CleToutObjet>, "prixCents"> & { prixCents?: number };
type Vue = Montree & { produit: ProduitPersonnalisable; href: string; nom: string };

/** Tout ce qui se clique : la surface, ce qu'elle montre, et son lien. */
function vues(produits: ProduitPersonnalisable[]): [string, Vue][] {
  const enVente = produitsParObjet(produits);
  const vue = (ou: string, m: Montree & { produit: ProduitPersonnalisable }, nom = "Miora"): [string, Vue] => {
    const texte = afficheUnNom(CREATIONS[m.creation]) ? m.produit.customTextMax : 0;
    return [`${ou} : ${m.objet} ${m.creation}`, { ...m, nom, href: lienFiche(m.produit.slug, texte, nom, m.creation, m.couleur) }];
  };
  return [
    ...enVitrine(enVente, HEROS).map((m) => vue("héros", m)),
    ...enVitrine(enVente, IDEES).map((m) => vue("idées", m)),
    ...techniquesMontrees(enVente).flatMap((m) => (m.produit ? [vue("techniques", { ...m, produit: m.produit })] : [])),
    ...cadeauxEnVente(enVente).flatMap((c) => c.objets.map((m) => vue(`cadeau ${c.nom}`, m, c.nom))),
    ...rangerVitrine(produits).flatMap(({ produit, modele }) => (modele ? [vue("boutique", { ...modele, produit })] : [])),
    ...enVitrine(enVente, OCCASIONS).map((m) => vue("occasions", m)),
    ...aProposer(produits, []).map((m) => vue("panier", m)),
    ...Object.values(enVente).flatMap((produit): [string, Vue][] => {
      const exemple = exempleDe(produit);
      return exemple ? [[`mercredi : ${exemple.objet} ${exemple.creation}`, { ...exemple, produit, href: lienExemple(produit, exemple) }]] : [];
    }),
    ...(enVente.gourde ? eventailDe(enVente.gourde).map((m) => vue("éventail", { ...m, produit: enVente.gourde! }, m.nom)) : []),
  ];
}

describe.each([
  ["démonstration", demonstration],
  ["production", production],
  ["tout en blanc", toutBlanc],
])("avec les données « %s »", (_, produits) => {
  it.each(vues(produits))("%s", (_, vue) => {
    const url = new URL(vue.href, "https://exemple.mg");
    const produit = produits.find((p) => url.pathname === `/products/${p.slug}`)!;
    const p = produitEtabli(produit)!;
    const ctx = { produits: [p], prenom: "Miora", exemple: "" };
    const param = (nom: string) => url.searchParams.get(nom) ?? "";
    const etat = demarrer(ctx, p.id, { perso: param("perso"), idee: param("idee"), couleur: param("couleur") });
    const dessin: Creation = CREATIONS[vue.creation];

    expect(p.objet).toBe(vue.objet);
    if (!TOUS_OBJETS[p.objet].fixe) expect(couleurDe(etat, ctx)).toBe(cleCouleur(vue.couleur ?? "#ffffff"));

    if (dessin.calques.some((c) => c.type === "photo")) {
      // La photo est un exemple : L'établi attend celle du client.
      expect(etat.onglet).toBe("photo");
      return;
    }
    const attendus = dessin.calques.map((c) => (c.type === "texte" ? { ...c, texte: c.texte.replaceAll("@", vue.nom) } : c));
    expect(etat.dessin.faces.devant).toHaveLength(attendus.length);
    attendus.forEach((c, i) => {
      const { type, couleur, texte, police, dessin: motif, forme, contour } = c as Record<string, unknown>;
      const voulu = Object.fromEntries(Object.entries({ type, couleur, texte, police, dessin: motif, forme, contour }).filter(([, v]) => v !== undefined));
      expect(etat.dessin.faces.devant[i]).toMatchObject(voulu);
    });
    expect(tressageDe(etat, ctx)).toBe(dessin.tressage ?? null);
    expect(estBrode(etat, ctx)).toBe(Boolean(dessin.broderie) && !vue.imprime);
    expect(devisServeur(p, versCreation(etat, ctx), tailleDe(etat, ctx)).unitaireCents).toEqual(vue.prixCents ?? expect.any(Number));
  });
});

describe("rien ne se perd en route", () => {
  it("les couleurs ouvertes suffisent à montrer toutes les créations de la maquette", () => {
    const enVente = produitsParObjet(production);
    const complet = (liste: readonly Parameters<typeof enVitrine>[1][number][]) => {
      const montres = enVitrine(enVente, liste);
      expect(montres.map((m) => [m.objet, m.creation, m.couleur])).toEqual(liste.map((m) => [m.objet, m.creation, m.couleur]));
    };
    for (const liste of [HEROS, IDEES, CREATIONS_BOUTIQUE, OCCASIONS, SUGGESTIONS, ...CADEAUX.map((c) => c.objets)]) complet(liste);
    expect(techniquesMontrees(enVente).map((x) => x.cle)).toEqual(TECHNIQUES.map((x) => x.cle).filter((cle) => cle !== "brode"));
    expect(techniquesMontrees(produitsParObjet(demonstration))).toHaveLength(TECHNIQUES.length);
  });
  it("tout en blanc, aucune broderie ni tressage n'est montré", () => {
    for (const [ou, v] of vues(toutBlanc)) {
      expect((CREATIONS[v.creation] as Creation).tressage, ou).toBeUndefined();
      expect(Boolean((CREATIONS[v.creation] as Creation).broderie), ou).toBe(Boolean(v.imprime));
    }
  });
});
