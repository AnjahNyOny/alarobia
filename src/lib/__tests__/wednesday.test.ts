import { describe, expect, it } from "vitest";
import { madagascarTime } from "../shipping";
import { choixDuMercredi, estMercredi, etatDuMercredi, jourEnBase, jourEtMois, lireJour, phraseDuMercredi, prochainMercrediLibre } from "../wednesday";

const jour = (iso: string) => new Date(`${iso}T00:00:00Z`);
const ligne = (iso: string, stock = 5) => ({ date: jour(iso), product: { stock } });
/** « Aujourd'hui » à Madagascar, comme la page le calcule. */
const le = (instant: string) => madagascarTime(new Date(instant));
const dates = (lignes: { date: Date }[]) => lignes.map((l) => l.date.toISOString().slice(0, 10));

describe("choixDuMercredi", () => {
  it("prend le dernier mercredi arrivé, range les autres du plus récent au plus ancien et tait les futurs", () => {
    const lignes = [ligne("2026-12-09"), ligne("2026-12-30"), ligne("2026-12-23"), ligne("2026-12-16")];
    const { enCours, precedents } = choixDuMercredi(lignes, le("2026-12-25T09:00:00Z"));
    expect(enCours).toBe(lignes[2]);
    expect(dates(precedents)).toEqual(["2026-12-16", "2026-12-09"]);
  });

  it("change à minuit à Madagascar, pas à minuit UTC", () => {
    const lignes = [ligne("2026-12-23"), ligne("2026-12-16")];
    expect(choixDuMercredi(lignes, le("2026-12-22T20:59:59Z")).enCours).toBe(lignes[1]);
    expect(choixDuMercredi(lignes, le("2026-12-22T21:00:00Z")).enCours).toBe(lignes[0]);
  });

  it("dure sept jours : le mardi suivant encore, plus le mercredi d'après", () => {
    const lignes = [ligne("2026-12-16")];
    expect(choixDuMercredi(lignes, le("2026-12-22T12:00:00Z")).enCours).toBe(lignes[0]);
    const apres = choixDuMercredi(lignes, le("2026-12-23T12:00:00Z"));
    expect(apres.enCours).toBeNull();
    expect(apres.precedents).toEqual(lignes);
  });

  it("n'a pas de choix en cours si le produit est épuisé, et ne le range pas dans les précédents", () => {
    const lignes = [ligne("2026-12-23", 0), ligne("2026-12-16", 0)];
    const { enCours, precedents } = choixDuMercredi(lignes, le("2026-12-25T09:00:00Z"));
    expect(enCours).toBeNull();
    expect(dates(precedents)).toEqual(["2026-12-16"]);
  });

  it("garde six précédents au plus", () => {
    const lignes = Array.from({ length: 9 }, (_, i) => ({ date: new Date(jour("2026-12-16").getTime() - i * 7 * 864e5), product: { stock: 1 } }));
    expect(dates(choixDuMercredi(lignes, le("2026-12-25T09:00:00Z")).precedents)).toEqual(dates(lignes.slice(0, 6)));
  });

  it("se passe de lignes", () => {
    expect(choixDuMercredi([], le("2026-12-25T09:00:00Z"))).toEqual({ enCours: null, precedents: [] });
  });
});

describe("dates du mercredi", () => {
  it("lit un jour du calendrier et refuse ce qui n'en est pas un", () => {
    expect(lireJour("2026-12-23")).toEqual(jour("2026-12-23"));
    for (const faux of ["", "23/12/2026", "2026-02-30", "2026-13-01", "2026-12-23T10:00"]) expect(lireJour(faux), faux).toBeNull();
  });
  it("reconnaît un mercredi", () => {
    expect(estMercredi(jour("2026-12-23"))).toBe(true);
    expect(estMercredi(jour("2026-12-22"))).toBe(false);
  });
  it("donne le jour de Madagascar tel qu'il est rangé en base", () => {
    expect(jourEnBase(le("2026-12-22T21:30:00Z"))).toEqual(jour("2026-12-23"));
  });
  it("dit si un mercredi est à venir, en cours ou passé", () => {
    const aujourdhui = le("2026-12-25T09:00:00Z");
    expect(["2026-12-30", "2026-12-23", "2026-12-16"].map((d) => etatDuMercredi(jour(d), aujourdhui))).toEqual(["aVenir", "enCours", "passe"]);
  });
  it("propose le premier mercredi libre, aujourd'hui compris", () => {
    expect(prochainMercrediLibre([], le("2026-12-23T09:00:00Z"))).toEqual(jour("2026-12-23"));
    expect(prochainMercrediLibre([jour("2026-12-30"), jour("2027-01-06")], le("2026-12-25T09:00:00Z"))).toEqual(jour("2027-01-13"));
  });
  it("écrit le jour et le mois, sans l'année, dans les trois langues", () => {
    expect(["fr", "en", "mg"].map((l) => jourEtMois(jour("2026-12-16"), l))).toEqual(["16 décembre", "December 16", "16 Desambra"]);
  });
});

describe("phraseDuMercredi", () => {
  const textes = { title: "Elle tient debout.", titleEn: "It stands up.", titleMg: "  " };
  it("suit la langue, puis le français, puis rien", () => {
    expect(phraseDuMercredi(textes, "en")).toBe("It stands up.");
    expect(phraseDuMercredi(textes, "mg")).toBe("Elle tient debout.");
    expect(phraseDuMercredi({ title: " ", titleEn: "", titleMg: "" }, "fr")).toBeNull();
  });
});
