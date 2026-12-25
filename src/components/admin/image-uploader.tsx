"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { reduceImage } from "@/components/customizer/send-image";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { cn } from "@/lib/utils";

/** Codes renvoyés par /api/admin/upload, traduits dans `admin.photos.errors`. */
const UPLOAD_ERRORS = ["forbidden", "missing", "type", "tooLarge"] as const;
type UploadErrorCode = (typeof UPLOAD_ERRORS)[number];
const isUploadError = (code: unknown): code is UploadErrorCode => (UPLOAD_ERRORS as readonly unknown[]).includes(code);

const MAX = 8;
const tile = "h-45 w-full rounded-[1.875rem] sm:h-47.5";

/** Photos du produit : ajout, retrait, ordre. La page garde la liste, l'aperçu montre la première. */
export function ImageUploader({ images, setImages }: { images: string[]; setImages: React.Dispatch<React.SetStateAction<string[]>> }) {
  const t = useTranslations("admin.photos");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [moving, setMoving] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files).slice(0, MAX - images.length);
    if (list.length === 0) return;
    setUploading(true);
    for (const file of list) {
      try {
        // Photo réduite à 2048 px dans le navigateur, comme l'image d'un client : une photo de téléphone de 8 Mo passe sous la limite d'envoi.
        // Ce que le navigateur ne sait pas réduire (AVIF, HEIC hors Safari, fichier qui n'est pas une image) part tel quel s'il tient
        // dans la limite, et le serveur tranche ; au-delà, l'hébergeur le refuserait sans explication, on s'arrête ici.
        const reduced = await reduceImage(file);
        if (!reduced.ok && file.size > MAX_UPLOAD_BYTES) {
          // Un HEIC que le navigateur ne lit pas (hors Safari) serait refusé pour son format même allégé : c'est ce qu'il faut dire.
          toast.error(t("failed", { file: file.name, error: t(reduced.error === "heic" ? "errors.type" : "errors.tooLarge") }));
          continue;
        }
        const body = new FormData();
        body.set("file", reduced.ok ? reduced.blob : file, file.name);
        const res = await fetch("/api/admin/upload", { method: "POST", body });
        const json = await res.json();
        if (!res.ok) toast.error(t("failed", { file: file.name, error: isUploadError(json.code) ? t(`errors.${json.code}`) : t("errors.unknown") }));
        else setImages((prev) => [...prev, json.url]);
      } catch {
        toast.error(t("offline", { file: file.name }));
      }
    }
    setUploading(false);
  }

  const place = (from: number, to: number) => setImages((prev) => prev.toSpliced(from, 1).toSpliced(to, 0, prev[from]));
  // Le bouton employé disparaît avec le changement : le focus passe à la photo qui a pris sa place.
  const focusPhoto = (i: number) => requestAnimationFrame(() => (list.current?.children[i]?.querySelector<HTMLElement>("[data-photo]") ?? list.current?.querySelector<HTMLElement>("li:last-child button"))?.focus());

  return (
    <div>
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <ul ref={list} className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fill,9.875rem)]">
        {images.map((src, i) => (
          <li
            key={src}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              setMoving(i);
            }}
            onDragEnd={() => setMoving(null)}
            onDragOver={(e) => moving !== null && e.preventDefault()}
            onDrop={(e) => {
              if (moving === null) return;
              e.preventDefault();
              place(moving, i);
              setMoving(null);
            }}
            className={cn("relative cursor-grab overflow-clip bg-[#f1f1f1]", tile, moving === i && "opacity-50")}
          >
            <Image data-photo tabIndex={-1} src={src} alt={t("photo", { n: i + 1 })} fill sizes="180px" draggable={false} className="rounded-[inherit] object-cover" />
            {i === 0 ? (
              <span className="absolute bottom-2.5 left-2.5 rounded-full bg-foreground px-3 py-1 text-[0.9375rem] font-semibold text-background">{t("main")}</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  place(i, 0);
                  focusPhoto(0);
                }}
                aria-label={t("firstLabel", { n: i + 1 })}
                className="absolute bottom-1.5 left-1.5 min-h-11 max-w-[calc(100%-0.75rem)] rounded-full bg-white px-3.5 text-[0.9375rem] font-semibold hover:bg-[#e6e6e6]"
              >
                {t("first")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setImages((prev) => prev.filter((_, j) => j !== i));
                focusPhoto(Math.min(i, images.length - 2));
              }}
              aria-label={t("remove", { n: i + 1 })}
              className="absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-white hover:bg-[#e6e6e6]"
            >
              <X className="size-5" aria-hidden />
            </button>
          </li>
        ))}
        {images.length < MAX && (
          <li>
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                upload(e.dataTransfer.files);
              }}
              disabled={uploading}
              className={cn("flex flex-col items-center justify-center gap-2 border-2 border-dashed border-foreground p-3 font-semibold hover:bg-muted", tile, dragging && "bg-jaune")}
            >
              {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Plus className="size-5" aria-hidden />}
              {uploading ? t("uploading") : t("add")}
            </button>
          </li>
        )}
      </ul>
      <p className="mt-3 text-[0.9375rem] text-muted-foreground">{t("hint")}</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => e.target.files && upload(e.target.files).then(() => (e.target.value = ""))} />
    </div>
  );
}
