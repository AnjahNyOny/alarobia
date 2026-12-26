import { cn } from "@/lib/utils";

/** Puce du catalogue : filtre de la vitrine, rayon, réglage de la liste. */
export const pilule = (active = false, className?: string) =>
  cn(
    "flex min-h-12 shrink-0 items-center rounded-full border-2 border-foreground px-5 text-base font-[650] whitespace-nowrap",
    active ? "bg-primary text-primary-foreground" : "hover:bg-foreground/10",
    className,
  );
