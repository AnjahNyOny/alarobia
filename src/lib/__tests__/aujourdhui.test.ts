import { describe, expect, it } from "vitest";
import { bientotEpuises, bilanVentes, bornes, evolution, jourPromis, joursVentes, meilleursProduits, nommer, periodeDe, rangeeDuJour } from "../aujourdhui";
import { calendarDayKey } from "../format";

const jour = (j: number, mois = 11) => new Date(2026, mois, j);
const AUJOURDHUI = new Date(2026, 11, 25, 16, 30);

const vente = (createdAt: string, totalCents = 1_000_000, autres = {}) => ({ createdAt: new Date(createdAt), totalCents, status: "PAID", paymentMethod: "MVOLA", paymentReference: null, ...autres });

describe("période", () => {
  it("lit 7, 30 ou 90 jours dans l'adresse, 30 pour toute autre valeur", () => {
    expect(["7", "30", "90", "8", "", undefined].map(periodeDe)).toEqual([7, 30, 90, 30, 30, 30]);
  });

  it("va de minuit à Antananarivo, aujourd'hui compris, et recule d'autant pour comparer", () => {
    const { premier, debut, avant } = bornes(7, AUJOURDHUI);
    expect(calendarDayKey(premier)).toBe("2026-12-19");
    expect(debut.toISOString()).toBe("2026-12-18T21:00:00.000Z");
    expect(avant.toISOString()).toBe("2026-12-11T21:00:00.000Z");
  });
});

describe("ventes", () => {
  const debut = new Date("2026-12-18T21:00:00Z");

  it("sépare la période de celle d'avant, à l'instant près", () => {
    const { periode, precedente } = bilanVentes([vente("2026-12-18T21:00:00Z", 3_000_000), vente("2026-12-20T08:00:00Z", 1_000_000), vente("2026-12-18T20:59:59Z", 500_000)], debut);
    expect(periode).toEqual({ encaisse: 4_000_000, commandes: 2, moyen: 2_000_000 });
    expect(precedente).toEqual({ encaisse: 500_000, commandes: 1, moyen: 500_000 });
  });

  it("ne compte que l'argent reçu : une commande payée au livreur compte une fois livrée", () => {
    const cod = { paymentMethod: "COD" };
    const commandes = [
      vente("2026-12-20T08:00:00Z", 100_000, { ...cod, status: "SHIPPED" }),
      vente("2026-12-20T08:00:00Z", 200_000, { ...cod, status: "PENDING" }),
      vente("2026-12-20T08:00:00Z", 400_000, { ...cod, status: "DELIVERED" }),
      vente("2026-12-20T08:00:00Z", 800_000, { status: "PENDING", paymentReference: "ABC123" }),
      vente("2026-12-20T08:00:00Z", 1_600_000, { status: "REFUNDED" }),
      vente("2026-12-20T08:00:00Z", 3_200_000, { status: "SHIPPED" }),
    ];
    expect(bilanVentes(commandes, debut).periode).toMatchObject({ encaisse: 3_600_000, commandes: 2 });
    expect(joursVentes(commandes, jour(20), 1)[0]).toMatchObject({ cents: 3_600_000, commandes: 2 });
  });

  it("arrondit le harona moyen à 100 Ar, et vaut 0 sans vente", () => {
    expect(bilanVentes([vente("2026-12-20T08:00:00Z", 4_711_500)], debut).periode.moyen).toBe(4_710_000);
    expect(bilanVentes([], debut).periode).toEqual({ encaisse: 0, commandes: 0, moyen: 0 });
  });

  it("compare en pour cent entiers, et pas du tout s'il n'y avait rien avant", () => {
    expect(evolution(118, 100)).toBe(18);
    expect(evolution(50, 100)).toBe(-50);
    expect(evolution(1001, 1000)).toBe(0);
    expect(Object.is(evolution(999, 1000), 0)).toBe(true);
    expect(evolution(0, 100)).toBe(-100);
    expect(evolution(5, 0)).toBeNull();
  });

  it("range chaque vente au jour où il est à Madagascar, jours vides compris", () => {
    const jours = joursVentes([vente("2026-12-19T20:30:00Z", 100_000), vente("2026-12-19T21:30:00Z", 200_000), vente("2026-12-20T09:00:00Z", 300_000)], jour(19), 3);
    expect(jours.map((j) => [calendarDayKey(j.jour), j.cents, j.commandes])).toEqual([
      ["2026-12-19", 100_000, 1],
      ["2026-12-20", 500_000, 2],
      ["2026-12-21", 0, 0],
    ]);
  });
});

describe("meilleursProduits", () => {
  const article = (productId: string | null, name: string, quantity: number, priceCents: number) => ({ productId, name, quantity, priceCents, imageUrl: null });
  const commande = (...items: ReturnType<typeof article>[]) => ({ ...vente("2026-12-20T08:00:00Z"), items });

  it("additionne un produit même renommé, et classe par montant", () => {
    const meilleurs = meilleursProduits([commande(article("t", "T-shirt", 1, 30), article("m", "Tasse", 5, 15)), commande(article("t", "T-shirt neuf", 2, 30))], 5);
    expect(meilleurs.map((p) => [p.productId, p.vendus, p.cents])).toEqual([["t", 3, 90], ["m", 5, 75]]);
  });

  it("garde un produit supprimé sous son nom, coupe la liste, et ignore ce qui n'est pas encaissé", () => {
    const annulee = { ...commande(article("x", "Annulé", 9, 99)), status: "CANCELLED" };
    expect(meilleursProduits([annulee, commande(article(null, "Ancien", 1, 50), article("a", "A", 1, 40), article("b", "B", 1, 30))], 2).map((p) => p.nom)).toEqual(["Ancien", "A"]);
  });
});

describe("bientotEpuises", () => {
  const produit = (id: string, stock: number, cases: [string, string, number][] = []) => ({ id, stock, variants: cases.map(([label, color, s]) => ({ id: `${id}-${label}${color}`, label, color, stock: s })) });

  it("nomme la taille et la couleur trop basses, les plus basses d'abord", () => {
    const bas = bientotEpuises([produit("gourde", 4), produit("tapis", 60), produit("tshirt", 80, [["M", "blanc", 40], ["XL", "noir", 3], ["S", "noir", 0]])]);
    expect(bas.map((b) => [b.produit.id, b.label, b.color, b.stock])).toEqual([["tshirt", "S", "noir", 0], ["tshirt", "XL", "noir", 3], ["gourde", "", "", 4]]);
  });
});

describe("rangeeDuJour", () => {
  const dessin = JSON.stringify({ template: "mug", color: "blanc", text: "Anjah", font: "enseigne", ink: "indigo", textSize: 50, textY: 50, image: null });
  const objet = (makeBy: Date | null = null, madeAt: Date | null = null, quantity = 1, customization: string | null = dessin) => ({ makeBy, madeAt, quantity, customization });
  const commande = (id: string, autres = {}) => ({
    id, number: id, status: "PAID", paymentMethod: "MVOLA", paymentReference: null as string | null, paymentDeclaredAt: null as Date | null, createdAt: jour(20), paidAt: null, readyAt: null as Date | null,
    estimatedDelivery: null as Date | null, gift: false, senderName: "", fullName: `${id} Rabe`, items: [objet()], ...autres,
  });
  const ids = (commandes: ReturnType<typeof commande>[]) => rangeeDuJour(commandes, AUJOURDHUI).map((c) => c.commande.id);

  it("commence par les paiements à vérifier, le plus ancien d'abord, puis suit l'échéance ou la date promise", () => {
    expect(
      ids([
        commande("tard", { items: [objet(jour(30))] }),
        commande("sansDate"),
        commande("marche", { items: [objet(null, null, 1, null)], estimatedDelivery: jour(28) }),
        commande("tot", { items: [objet(jour(30)), objet(jour(26))], estimatedDelivery: jour(31) }),
        commande("paie2", { status: "PENDING", paymentReference: "B", paymentDeclaredAt: jour(25) }),
        commande("paie1", { status: "PENDING", paymentReference: "A", paymentDeclaredAt: jour(24) }),
        commande("impayee", { status: "PENDING" }),
        commande("partie", { status: "SHIPPED" }),
      ]),
    ).toEqual(["paie1", "paie2", "tot", "marche", "tard", "sansDate"]);
  });

  it("compte les exemplaires qui restent à fabriquer ; un objet coché n'est plus une échéance", () => {
    const [c] = rangeeDuJour([commande("a", { items: [objet(jour(20), jour(20), 2), objet(jour(27), null, 3), objet(null, null, 5, null)] })], AUJOURDHUI);
    expect(c).toMatchObject({ etat: "fabriquer", reste: 3, retard: null });
  });

  it("dit ce qui est en retard : la date promise avant la fabrication ; l'échéance du jour n'est pas un retard", () => {
    const retard = (autres: object) => rangeeDuJour([commande("a", autres)], AUJOURDHUI)[0].retard;
    expect(retard({ items: [objet(jour(24))], estimatedDelivery: jour(28) })).toBe("fabrication");
    expect(retard({ items: [objet(jour(20))], estimatedDelivery: jour(24) })).toBe("livraison");
    expect(retard({ items: [objet(jour(25))], estimatedDelivery: jour(25) })).toBeNull();
    expect(retard({ readyAt: jour(24), items: [objet(jour(20), jour(24))], estimatedDelivery: jour(24) })).toBe("livraison");
  });

  it("n'annonce aucun retard sur un paiement à vérifier", () => {
    expect(rangeeDuJour([commande("a", { status: "PENDING", paymentReference: "A", items: [objet(jour(2))], estimatedDelivery: jour(3) })], AUJOURDHUI)[0]).toMatchObject({ etat: "verifier", retard: null });
  });
});

describe("nommer", () => {
  const c = (id: string, fullName: string, autres = {}) => ({ id, number: `AL-${id}`, gift: false, senderName: "", fullName, ...autres });
  it("dit le prénom, le nom entier si deux le partagent, puis le numéro", () => {
    const noms = nommer([c("1", "Miora Rasoa"), c("2", "Soa Nirina"), c("3", "Soa Rakoto"), c("4", "Hery Rabe"), c("5", "Hery Rabe"), c("6", "Lala", { gift: true, senderName: "Tahina Ravelo" })]);
    expect([...noms.values()]).toEqual(["Miora", "Soa Nirina", "Soa Rakoto", "Hery Rabe (AL-4)", "Hery Rabe (AL-5)", "Tahina"]);
  });
});

describe("jourPromis", () => {
  it("dit le jour seul dans la semaine qui vient, avec sa date au-delà ou une fois passé", () => {
    const dire = (d: Date) => jourPromis(d, AUJOURDHUI, "fr");
    expect(dire(jour(30)).jour).toBe("mercredi");
    expect(dire(jour(31)).jour).toBe("jeudi");
    expect(dire(new Date(2027, 0, 1)).jour).toBe("vendredi 1 janvier");
    expect(dire(jour(23)).jour).toBe("mercredi 23");
    expect(dire(jour(26)).proche).toBe("demain");
    expect(dire(jour(25)).proche).toBe("aujourdhui");
  });
});
