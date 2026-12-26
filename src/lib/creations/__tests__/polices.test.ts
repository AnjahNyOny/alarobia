import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { facesPretes } from "../polices";

const face = {} as FontFace;

describe("facesPretes", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("rend tout de suite une police déjà connue", async () => {
    const charger = vi.fn(async () => [face]);
    await expect(facesPretes(charger)).resolves.toEqual([face]);
    expect(charger).toHaveBeenCalledTimes(1);
  });

  it("redemande quand Safari ne connaît pas encore la feuille qu'il vient de charger", async () => {
    const charger = vi.fn<() => Promise<FontFace[]>>().mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValue([face]);
    const faces = facesPretes(charger);
    await vi.runAllTimersAsync();
    await expect(faces).resolves.toEqual([face]);
    expect(charger).toHaveBeenCalledTimes(3);
  });

  it("renonce au bout de trois secondes pour une police absente", async () => {
    const debut = Date.now();
    const faces = facesPretes(async () => []);
    await vi.runAllTimersAsync();
    await expect(faces).resolves.toEqual([]);
    expect(Date.now() - debut).toBeGreaterThanOrEqual(3000);
    expect(Date.now() - debut).toBeLessThan(3200);
  });

  it("laisse passer un échec de téléchargement", async () => {
    await expect(facesPretes(() => Promise.reject(new Error("réseau")))).rejects.toThrow("réseau");
  });
});
