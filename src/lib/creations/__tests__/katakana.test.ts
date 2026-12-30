import { describe, expect, it } from "vitest";
import { katakana } from "../katakana";

describe("katakana", () => {
  it.each([
    ["Miora", "ミオラ"], ["Tahina", "タヒナ"], ["MIORA", "ミオラ"], ["Soa", "ソア"], ["Hery", "ヘリ"], ["Rivo", "リヴォ"], ["Koloina", "コロイナ"],
    ["Fanomezantsoa", "ファノメザンツォア"], ["Sarindra", "サリンドラ"], ["Andry", "アンドリ"], ["Tsiory", "ツィオリ"], ["Fitia", "フィティア"], ["Miray", "ミライ"],
    ["Mbola", "ムボラ"], ["Njaka", "ンジャカ"], ["Tiana", "ティアナ"], ["Tyana", "ティアナ"], ["Bebe", "ベベ"], ["Mamabe", "ママベ"], ["Haingo", "ハインゴ"], ["Maya", "マヤ"], ["Zoky", "ゾキ"],
  ])("écrit un prénom malgache : %s", (nom, attendu) => expect(katakana(nom)).toBe(attendu));

  it.each([["Anna", "アンナ"], ["Vanessa", "ヴァネサ"], ["Laura", "ローラ"], ["Mélina", "メリナ"], ["Aïcha", "アイシャ"], ["Jean", "ジャン"], ["Marie", "マリー"], ["Nicolas", "ニコラ"], ["Thomas", "トマ"], ["Claire", "クレール"], ["Julia", "ジュリア"], ["Clara", "クララ"]])(
    "écrit un prénom français : %s",
    (nom, attendu) => expect(katakana(nom)).toBe(attendu),
  );

  it("sépare les prénoms composés", () => {
    expect(katakana("Marie-Soa")).toBe("マリー・ソア");
    expect(katakana(" Ny  Aina ")).toBe("ニ・アイナ");
  });

  it.each(["", "  ", "R2D2", "Wołodia", "Геннадий", "ミオラ", "Soa!", "Gwendal", "Ombeline", "Marie-Ombeline", "Angela", "👑"])("laisse la place vide plutôt que d'inventer : « %s »", (nom) => expect(katakana(nom)).toBeNull());
});
