import { describe, expect, it } from "vitest";
import { parseDays } from "@/lib/techniques";
import en from "../../../../../messages/en.json";
import fr from "../../../../../messages/fr.json";
import mg from "../../../../../messages/mg.json";

/** Les jours préremplis dans la fiche (« 2 à 3 ») sont renvoyés tels quels : le serveur doit savoir les relire dans chaque langue. */
describe("jours de fabrication préremplis", () => {
  for (const [locale, messages] of Object.entries({ fr, en, mg })) {
    it(`${locale} : relus par parseDays`, () => {
      const text = messages.admin.customization.daysRange.replace("{min}", "2").replace("{max}", "3");
      expect(parseDays(text)).toEqual({ minDays: 2, maxDays: 3 });
    });
  }
});
