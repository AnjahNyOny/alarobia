import { describe, expect, it } from "vitest";
import { parseVariants } from "@/lib/variants";
import { addColor, addSize, cellValue, gridFrom, nextSize, removeColor, removeSize, restore, rowsOf, setCell, sumOf, type Grid } from "../stock-grid";

/** Quantités telles qu'elles partent au serveur, « taille/couleur:quantité ». */
const sent = (grid: Grid) => rowsOf(grid).map((r) => `${r.label}/${r.color}:${r.stock}`);
const empty = (stock = 0) => gridFrom({ stock, variants: [] });
const sizes = () =>
  gridFrom({
    stock: 5,
    variants: [
      { label: "S", color: "", stock: 2 },
      { label: "M", color: "", stock: 3 },
    ],
  });
const label = (grid: Grid, text: string) => grid.sizes.find((s) => s.label === text)!.key;

describe("nextSize", () => {
  it("propose la taille qui suit la plus grande", () => {
    expect(nextSize(["S", "M", "L", "XL"])).toBe("XXL");
    expect(nextSize([" m "])).toBe("L");
  });
  it("comble un trou quand la plus grande est déjà là", () => {
    expect(nextSize(["S", "L", "XL", "XXL", "XXXL"])).toBe("M");
  });
  it("ne propose rien sans taille, avec des tailles d'un autre genre, ou quand toutes y sont", () => {
    expect(nextSize([])).toBeNull();
    expect(nextSize(["3 mois", "6 mois"])).toBeNull();
    expect(nextSize(["S", ""])).toBeNull();
    expect(nextSize(["S", "M", "L", "XL", "XXL", "XXXL"])).toBeNull();
  });
});

describe("les quatre cas de stock", () => {
  it("stock unique : aucune case n'est envoyée", () => {
    const grid = empty(7);
    expect(rowsOf(grid)).toEqual([]);
    expect(cellValue(grid, "", "")).toBe("7");
  });
  it("relit les cases enregistrées, une case absente vaut 0", () => {
    const grid = gridFrom({
      stock: 6,
      variants: [
        { label: "S", color: "noir", stock: 1 },
        { label: "S", color: "blanc", stock: 2 },
        { label: "M", color: "blanc", stock: 3 },
      ],
    });
    expect(sent(grid)).toEqual(["S/blanc:2", "M/blanc:3", "S/noir:1", "M/noir:0"]);
  });
  it("les cases envoyées gardent l'ordre des tailles et passent la validation", () => {
    let grid = addColor(addColor(sizes(), "noir"), "jaune");
    grid = addSize(grid, "L");
    const parsed = parseVariants(rowsOf(grid));
    expect(parsed.ok && [...new Set(parsed.variants.map((v) => v.label))]).toEqual(["S", "M", "L"]);
    expect(parsed.ok && parsed.totalStock).toBe(5);
  });
});

describe("couleurs", () => {
  it("la première reprend les quantités saisies, les suivantes partent de 0, dans l'ordre de la palette", () => {
    const one = addColor(sizes(), "noir");
    expect(sent(one)).toEqual(["S/noir:2", "M/noir:3"]);
    expect(sent(addColor(one, "jaune"))).toEqual(["S/jaune:0", "M/jaune:0", "S/noir:2", "M/noir:3"]);
  });
  it("sans taille, la première couleur reprend le stock unique", () => {
    expect(sent(addColor(empty(9), "vert"))).toEqual(["/vert:9"]);
  });
  it("retirer la dernière rend un stock sans couleur, avec ses quantités", () => {
    const { grid, removed } = removeColor(addColor(sizes(), "noir"), "noir");
    expect(sent(grid)).toEqual(["S/:2", "M/:3"]);
    expect(removed).toMatchObject({ kind: "color", count: 5, last: true });
  });
  it("retirer une couleur en perd les quantités, « Rétablir » les rend sans toucher au reste", () => {
    const two = setCell(addColor(addColor(empty(4), "noir"), "blanc"), "", "blanc", "6");
    const { grid, removed } = removeColor(two, "blanc");
    expect(sent(grid)).toEqual(["/noir:4"]);
    expect(removed).toMatchObject({ count: 6, last: false });
    expect(sent(restore(setCell(grid, "", "noir", "1"), removed))).toEqual(["/blanc:6", "/noir:1"]);
  });
  it("rétablir la dernière couleur ne laisse pas de stock sans couleur", () => {
    const { grid, removed } = removeColor(addColor(empty(4), "noir"), "noir");
    const back = restore(grid, removed);
    expect(sent(back)).toEqual(["/noir:4"]);
    expect(sent(addColor(back, "blanc"))).toEqual(["/blanc:0", "/noir:4"]);
  });
});

describe("tailles", () => {
  it("la première reprend les quantités de l'objet sans taille, les suivantes partent de 0", () => {
    const grid = addSize(addSize(empty(8), "S"), "M");
    expect(sent(grid)).toEqual(["S/:8", "M/:0"]);
  });
  it("une taille qui comble un trou se range à sa place", () => {
    const grid = gridFrom({ stock: 0, variants: ["S", "L", "XXXL"].map((l) => ({ label: l, color: "", stock: 0 })) });
    expect(addSize(grid, "M").sizes.map((s) => s.label)).toEqual(["S", "M", "L", "XXXL"]);
  });
  it("retirer puis rétablir une taille lui rend sa place, ses quantités et sa surface", () => {
    const start = gridFrom({
      stock: 5,
      variants: [
        { label: "S", color: "", stock: 2 },
        { label: "M", color: "", stock: 3 },
      ],
      printAreas: [{ label: "S", widthMm: 280, heightMm: 375 }],
    });
    const { grid, removed } = removeSize(start, label(start, "S"));
    expect(sent(grid)).toEqual(["M/:3"]);
    expect(removed).toMatchObject({ kind: "size", label: "S", count: 2, last: false });
    const back = restore(grid, removed);
    expect(sent(back)).toEqual(["S/:2", "M/:3"]);
    expect(back.sizes[0]).toMatchObject({ width: "28", height: "37,5" });
  });
  it("retirer la dernière garde les quantités", () => {
    const one = addSize(empty(8), "S");
    const { grid, removed } = removeSize(one, one.sizes[0].key);
    expect(cellValue(grid, "", "")).toBe("8");
    expect(removed.last).toBe(true);
    expect(sent(restore(grid, removed))).toEqual(["S/:8"]);
  });
});

describe("sumOf", () => {
  it("ne compte que les nombres entiers", () => {
    expect(sumOf(["2", " 3 ", "", "abc", "-1"])).toBe(5);
  });
});
