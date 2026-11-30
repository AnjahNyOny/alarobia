"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { sideHasContent, type Design, type Template } from "@/lib/customization";
import { PRINT_ZONES } from "@/lib/customizer/layout";
import { MOCKUP_FRAME, MOCKUPS, pickLayer, pointerToZone, type LayerHit } from "@/lib/customizer/mockup";
import { cn } from "@/lib/utils";
import { useDesignAssets } from "./customizer-context";
import { layoutFor, loadImage, paintMockup } from "./texture";

/**
 * Aperçu photo-réaliste en direct de l'objet personnalisé : projette tous les textes et images de la face
 * active sur la photo studio (teintée à la couleur choisie) et permet de sélectionner et déplacer chaque
 * élément directement au doigt ou à la souris.
 */
export default function LiveObject({
  template,
  design,
  label,
  className,
  caption = true,
  showGuide = false,
  onSelect,
  onMoveLayer,
  onReady,
}: {
  template: Template;
  design: Design;
  /** Description de l'objet pour les lecteurs d'écran. */
  label: string;
  /** Taille et fond du cadre. */
  className?: string;
  /** Ligne d'aide sous le cadre. */
  caption?: boolean;
  /** Afficher en permanence le contour de la zone imprimable. */
  showGuide?: boolean;
  /** Appelé lorsqu'un calque est touché sur le canevas. */
  onSelect?: (hit: LayerHit) => void;
  /** Appelé lors du glisser-déposer direct d'un calque sur la zone imprimable. */
  onMoveLayer?: (hit: LayerHit, x: number, y: number) => void;
  /** Appelé quand la photo de base est peinte à l'écran (la page d'accueil retire alors son image fixe). */
  onReady?: () => void;
}) {
  const t = useTranslations("customizer");
  const { images, ready } = useDesignAssets(design);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mockup, setMockup] = useState<{ src: string; element: HTMLImageElement } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<{
    hit: LayerHit;
    startZone: { x: number; y: number };
    startPos: { x: number; y: number };
  } | null>(null);
  const notified = useRef(false);

  const spec = MOCKUPS[template][design.side];
  const oppositeSrc = MOCKUPS[template][design.side === "front" ? "back" : "front"].src;

  useEffect(() => {
    let active = true;
    loadImage(spec.src).then(
      (element) => active && setMockup({ src: spec.src, element }),
      () => {},
    );
    // Préchargement discret de l'autre face pour un passage Devant ↔ Arrière instantané.
    loadImage(oppositeSrc).catch(() => {});
    return () => {
      active = false;
    };
  }, [spec.src, oppositeSrc]);

  const activeMockup = mockup?.src === spec.src ? mockup.element : null;

  useEffect(() => {
    if (!canvas.current || !activeMockup) return;
    paintMockup(canvas.current, template, design, activeMockup, images, 900, { guide: dragging || showGuide });
    if (!notified.current) {
      notified.current = true;
      onReady?.();
    }
  }, [template, design, activeMockup, images, ready, dragging, showGuide, onReady]);

  const hasContent = sideHasContent(design[design.side]);
  const canDrag = Boolean(onMoveLayer && hasContent);

  const clientToFrame = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const side = Math.min(rect.width, rect.height) || 1;
    const offsetX = (rect.width - side) / 2;
    const offsetY = (rect.height - side) / 2;
    return {
      px: ((e.clientX - rect.left - offsetX) / side) * MOCKUP_FRAME,
      py: ((e.clientY - rect.top - offsetY) / side) * MOCKUP_FRAME,
    };
  };

  const angle = spec.projection.kind === "fabric" ? spec.projection.angle ?? 0 : 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDrag || !onMoveLayer) return;
    const { px, py } = clientToFrame(e);
    const zonePct = pointerToZone(px, py, spec.zone, angle);
    const zoneSize = PRINT_ZONES[template];
    const layout = layoutFor(template, design, images);
    const hit = pickLayer({ x: (zonePct.x / 100) * zoneSize.width, y: (zonePct.y / 100) * zoneSize.height }, layout);
    if (!hit) return;

    const activeSide = design[design.side];
    const startLayer =
      hit.kind === "text"
        ? activeSide.texts.find((t) => t.id === hit.id)
        : activeSide.images.find((i) => i.id === hit.id);
    if (!startLayer) return;

    onSelect?.(hit);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      hit,
      startZone: zonePct,
      startPos: { x: startLayer.x, y: startLayer.y },
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragState.current;
    if (!drag || !onMoveLayer) return;
    const { px, py } = clientToFrame(e);
    const current = pointerToZone(px, py, spec.zone, angle);
    const nextX = Math.min(100, Math.max(0, Math.round(drag.startPos.x + (current.x - drag.startZone.x))));
    const nextY = Math.min(100, Math.max(0, Math.round(drag.startPos.y + (current.y - drag.startZone.y))));
    onMoveLayer(drag.hit, nextX, nextY);
  };

  const endDrag = () => {
    if (!dragState.current) return;
    dragState.current = null;
    setDragging(false);
  };

  return (
    <>
      <div className={cn("relative overflow-hidden", className)}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={label}
          data-view="mockup"
          data-side={design.side}
          style={canDrag ? { touchAction: "none", cursor: dragging ? "grabbing" : "grab" } : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="size-full object-contain"
        />
      </div>
      {caption && <p className="mt-2 text-sm text-muted-foreground">{hasContent ? t("dragHint") : t("emptyHint")}</p>}
    </>
  );
}
