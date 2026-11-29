"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { isPrinted, type Design, type Template } from "@/lib/customization";
import { PRINT_ZONES } from "@/lib/customizer/layout";
import { MOCKUP_FRAME, MOCKUPS, pickLayer, pointerToZone } from "@/lib/customizer/mockup";
import { cn } from "@/lib/utils";
import { useDesignAssets } from "./customizer-context";
import { layoutFor, loadImage, paintMockup } from "./texture";

/**
 * Aperçu photo-réaliste en direct de l'objet personnalisé : projette le texte et l'image du client
 * sur la photo studio (devant ou arrière) et permet de déplacer l'élément directement au doigt ou à la souris.
 */
export default function LiveObject({
  template,
  design,
  label,
  className,
  caption = true,
  onMove,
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
  /** Appelé lors du glisser-déposer direct sur la zone imprimable. */
  onMove?: (changes: Partial<Design>) => void;
  /** Appelé quand la photo de base est peinte à l'écran (la page d'accueil retire alors son image fixe). */
  onReady?: () => void;
}) {
  const t = useTranslations("customizer");
  const { image, ready } = useDesignAssets(design);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mockup, setMockup] = useState<{ src: string; element: HTMLImageElement } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<{
    layer: "text" | "image";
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
    paintMockup(canvas.current, template, design, activeMockup, image, 900, { guide: dragging });
    if (!notified.current) {
      notified.current = true;
      onReady?.();
    }
  }, [template, design, activeMockup, image, ready, dragging, onReady]);

  const printed = isPrinted(design);
  const canDrag = Boolean(onMove && printed);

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
    if (!canDrag || !onMove) return;
    const { px, py } = clientToFrame(e);
    const zonePct = pointerToZone(px, py, spec.zone, angle);
    const zoneSize = PRINT_ZONES[template];
    const layout = layoutFor(template, design, image);
    const layer = pickLayer({ x: (zonePct.x / 100) * zoneSize.width, y: (zonePct.y / 100) * zoneSize.height }, layout);
    if (!layer) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      layer,
      startZone: zonePct,
      startPos: layer === "text" ? { x: design.textX, y: design.textY } : { x: design.imageX, y: design.imageY },
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragState.current;
    if (!drag || !onMove) return;
    const { px, py } = clientToFrame(e);
    const current = pointerToZone(px, py, spec.zone, angle);
    const nextX = Math.min(100, Math.max(0, Math.round(drag.startPos.x + (current.x - drag.startZone.x))));
    const nextY = Math.min(100, Math.max(0, Math.round(drag.startPos.y + (current.y - drag.startZone.y))));
    onMove(drag.layer === "text" ? { textX: nextX, textY: nextY } : { imageX: nextX, imageY: nextY });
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
      {caption && <p className="mt-2 text-sm text-muted-foreground">{printed ? t("dragHint") : t("emptyHint")}</p>}
    </>
  );
}
