import { formatDate } from "./format";
import { madagascarTime } from "./shipping";

/** Instant → son jour à Madagascar, écrit en entier ; l'année seulement si ce n'est pas l'année en cours (« 3 septembre »). */
export function formatJour(instant: Date, locale: string, now = new Date()) {
  const date = madagascarTime(instant);
  return formatDate(date, locale, date.getFullYear() === madagascarTime(now).getFullYear() ? "day" : "long");
}
