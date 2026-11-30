"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  cleanText,
  createImageLayer,
  createTextLayer,
  defaultDesign,
  inkFor,
  MAX_IMAGES_PER_SIDE,
  MAX_TEXTS_PER_SIDE,
  MAX_TOTAL_IMAGES,
  type CustomizerOptions,
  type Design,
  type ImageLayer,
  type Side,
  type TextLayer,
} from "@/lib/customization";
import type { LayerHit } from "@/lib/customizer/mockup";
import { loadExoticFonts } from "./fonts";
import { ensureFont, loadImage } from "./texture";

/**
 * État partagé entre l'aperçu (colonne de gauche de la fiche) et les réglages (colonne de droite) :
 * l'onglet ouvert, l'outil actif (Texte / Images / Couleur), le dessin multi-faces/multi-calques
 * et le calque sélectionné. Le dessin reste en mémoire quand on revient aux photos.
 */
type Mode = "photos" | "custom";
export type ToolTab = "text" | "images" | "color";

type Value = {
  options: CustomizerOptions;
  mode: Mode;
  setMode: (mode: Mode) => void;
  activeTool: ToolTab;
  setActiveTool: (tool: ToolTab) => void;
  design: Design;
  selected: LayerHit | null;
  setSelected: (hit: LayerHit | null) => void;
  setSide: (side: Side) => void;
  setColor: (color: string) => void;
  addText: (initial?: string) => string | null;
  updateText: (id: string, changes: Partial<Omit<TextLayer, "id">>) => void;
  removeText: (id: string) => void;
  addImage: (file: string) => string | null;
  updateImage: (id: string, changes: Partial<Omit<ImageLayer, "id">>) => void;
  removeImage: (id: string) => void;
  moveLayer: (hit: LayerHit, x: number, y: number) => void;
};

const Context = createContext<Value | null>(null);

/** Enveloppe de la fiche produit : sans réglages de personnalisation, elle ne fait rien. */
export function CustomizerShell({ options, initialText = "", children }: { options: CustomizerOptions | null; initialText?: string; children: React.ReactNode }) {
  return options ? (
    <CustomizerProvider options={options} initialText={initialText}>
      {children}
    </CustomizerProvider>
  ) : (
    children
  );
}

function makeInitialDesign(options: CustomizerOptions, initialText: string): Design {
  const base = defaultDesign(options);
  const cleaned = cleanText(initialText);
  if (!cleaned || options.textMax <= 0) return base;
  return {
    ...base,
    front: {
      texts: [createTextLayer({ id: "t-1", text: cleaned, color: inkFor(base.color) })],
      images: [],
    },
  };
}

function CustomizerProvider({ options, initialText, children }: { options: CustomizerOptions; initialText: string; children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>(initialText ? "custom" : "photos");
  const [activeTool, setActiveTool] = useState<ToolTab>(() => (options.textMax > 0 ? "text" : options.allowImage ? "images" : "color"));
  const [design, setDesign] = useState<Design>(() => makeInitialDesign(options, initialText));
  const [selected, setSelectedState] = useState<LayerHit | null>(() => (cleanText(initialText) ? { kind: "text", id: "t-1" } : null));

  // Charge la collection de polices exotiques uniquement quand l'onglet Personnaliser est ouvert
  useEffect(() => {
    if (mode === "custom") loadExoticFonts();
  }, [mode]);

  const setSelected = useCallback((hit: LayerHit | null) => {
    setSelectedState(hit);
    if (hit?.kind === "text") setActiveTool("text");
    else if (hit?.kind === "image") setActiveTool("images");
  }, []);

  const setSide = useCallback((side: Side) => {
    setDesign((d) => {
      if (d.side === side) return d;
      const target = d[side];
      const nextSel: LayerHit | null = target.texts[0]
        ? { kind: "text", id: target.texts[0].id }
        : target.images[0]
          ? { kind: "image", id: target.images[0].id }
          : null;
      setSelectedState(nextSel);
      return { ...d, side };
    });
  }, []);

  const setColor = useCallback((color: string) => {
    setDesign((d) => ({ ...d, color }));
  }, []);

  const addText = useCallback((initial = "") => {
    let createdId: string | null = null;
    setDesign((d) => {
      const current = d[d.side];
      if (current.texts.length >= MAX_TEXTS_PER_SIDE) return d;
      const offset = current.texts.length * 10;
      const layer = createTextLayer({
        text: initial,
        color: inkFor(d.color),
        y: Math.min(88, 42 + offset),
      });
      createdId = layer.id;
      return { ...d, [d.side]: { ...current, texts: [...current.texts, layer] } };
    });
    if (createdId) {
      setSelectedState({ kind: "text", id: createdId });
      setActiveTool("text");
    }
    return createdId;
  }, []);

  const updateText = useCallback((id: string, changes: Partial<Omit<TextLayer, "id">>) => {
    setDesign((d) => {
      const current = d[d.side];
      const idx = current.texts.findIndex((t) => t.id === id);
      if (idx < 0) return d;
      const texts = current.texts.map((t) => (t.id === id ? { ...t, ...changes } : t));
      return { ...d, [d.side]: { ...current, texts } };
    });
  }, []);

  const removeText = useCallback((id: string) => {
    setDesign((d) => {
      const current = d[d.side];
      const texts = current.texts.filter((t) => t.id !== id);
      return { ...d, [d.side]: { ...current, texts } };
    });
    setSelectedState((prev) => (prev?.kind === "text" && prev.id === id ? null : prev));
  }, []);

  const addImage = useCallback((file: string) => {
    let createdId: string | null = null;
    setDesign((d) => {
      const current = d[d.side];
      const total = d.front.images.length + d.back.images.length;
      if (current.images.length >= MAX_IMAGES_PER_SIDE || total >= MAX_TOTAL_IMAGES) return d;
      const step = current.images.length;
      const x = Math.min(85, Math.max(15, 50 + (step % 2 === 0 ? 1 : -1) * Math.min(20, step * 8)));
      const y = Math.min(85, Math.max(15, 50 + Math.floor(step / 2) * 10));
      const layer = createImageLayer(file, { x, y, size: step === 0 ? 68 : 48 });
      createdId = layer.id;
      return { ...d, [d.side]: { ...current, images: [...current.images, layer] } };
    });
    if (createdId) {
      setSelectedState({ kind: "image", id: createdId });
      setActiveTool("images");
    }
    return createdId;
  }, []);

  const updateImage = useCallback((id: string, changes: Partial<Omit<ImageLayer, "id">>) => {
    setDesign((d) => {
      const current = d[d.side];
      const images = current.images.map((img) => (img.id === id ? { ...img, ...changes } : img));
      return { ...d, [d.side]: { ...current, images } };
    });
  }, []);

  const removeImage = useCallback((id: string) => {
    setDesign((d) => {
      const current = d[d.side];
      const images = current.images.filter((img) => img.id !== id);
      return { ...d, [d.side]: { ...current, images } };
    });
    setSelectedState((prev) => (prev?.kind === "image" && prev.id === id ? null : prev));
  }, []);

  const moveLayer = useCallback((hit: LayerHit, x: number, y: number) => {
    setDesign((d) => {
      const current = d[d.side];
      if (hit.kind === "text") {
        return { ...d, [d.side]: { ...current, texts: current.texts.map((t) => (t.id === hit.id ? { ...t, x, y } : t)) } };
      }
      return { ...d, [d.side]: { ...current, images: current.images.map((img) => (img.id === hit.id ? { ...img, x, y } : img)) } };
    });
  }, []);

  const value = useMemo<Value>(
    () => ({
      options,
      mode,
      setMode,
      activeTool,
      setActiveTool,
      design,
      selected,
      setSelected,
      setSide,
      setColor,
      addText,
      updateText,
      removeText,
      addImage,
      updateImage,
      removeImage,
      moveLayer,
    }),
    [options, mode, activeTool, design, selected, setSelected, setSide, setColor, addText, updateText, removeText, addImage, updateImage, removeImage, moveLayer],
  );
  return (
    <Context.Provider value={value}>
      <div data-custom-mode={mode}>{children}</div>
    </Context.Provider>
  );
}

/** `null` hors d'un produit personnalisable. */
export const useCustomizer = () => useContext(Context);

/**
 * Ce qu'il faut avoir chargé avant de peindre la face active : toutes ses images et ses polices.
 * `ready` s'incrémente à chaque chargement terminé pour déclencher le repeint du canevas.
 */
export function useDesignAssets(design: Design) {
  const [loadedMap, setLoadedMap] = useState<Map<string, HTMLImageElement>>(() => new Map());
  const [ready, setReady] = useState(0);

  const sideDesign = design[design.side];
  const fileKey = sideDesign.images.map((i) => i.file).join("|");
  const fontKey = sideDesign.texts.map((t) => `${t.font}:${t.text}`).join("|");

  useEffect(() => {
    if (!fileKey) return;
    let current = true;
    const files = [...new Set(fileKey.split("|").filter(Boolean))];
    Promise.all(
      files.map(async (file) => {
        try {
          const el = await loadImage(`/uploads/${file}`);
          return [file, el] as const;
        } catch {
          return null;
        }
      }),
    ).then((entries) => {
      if (!current) return;
      setLoadedMap((prev) => {
        const next = new Map(prev);
        let changed = false;
        for (const entry of entries) {
          if (entry && next.get(entry[0]) !== entry[1]) {
            next.set(entry[0], entry[1]);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    return () => {
      current = false;
    };
  }, [fileKey]);

  useEffect(() => {
    if (!fontKey) return;
    let current = true;
    const pairs = fontKey.split("|").filter(Boolean);
    Promise.all(
      pairs.map((pair) => {
        const sep = pair.indexOf(":");
        const font = pair.slice(0, sep) as TextLayer["font"];
        const text = pair.slice(sep + 1);
        return ensureFont(font, text);
      }),
    ).then(() => {
      if (current) setReady((n) => n + 1);
    });
    return () => {
      current = false;
    };
  }, [fontKey]);

  return { images: loadedMap, ready };
}
