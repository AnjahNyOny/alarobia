import { describe, expect, it } from "vitest";
import { passwordMail } from "../mail/password-mail";
import { translateMail } from "../mail/translate";

/* E-mail « Mot de passe oublié ? » : fonction pure, dans la langue de la page, lien à jeton derrière un #. */
const ctx = { translate: translateMail, base: "https://alarobia.example", replyTo: undefined };
const build = (locale: "fr" | "en" | "mg", email = "rakoto@exemple.mg") => passwordMail({ email, token: "aaa.bbb.ccc", locale }, ctx);

describe("passwordMail", () => {
  it("porte le lien, la durée et la phrase pour qui n'a rien demandé", () => {
    const mail = build("fr");
    expect(mail.to).toBe("rakoto@exemple.mg");
    expect(mail.text).toContain("Choisir un nouveau mot de passe\nhttps://alarobia.example/fr/password/reset#aaa.bbb.ccc");
    expect(mail.html).toContain('href="https://alarobia.example/fr/password/reset#aaa.bbb.ccc"');
    expect(mail.text).toContain("une heure");
    expect(mail.text).toContain("Si vous n'avez rien demandé, ignorez ce message : votre mot de passe ne change pas.");
  });

  it("est écrit dans la langue de la page, lien compris", () => {
    const subjects = new Set<string>();
    for (const locale of ["fr", "en", "mg"] as const) {
      const mail = build(locale);
      subjects.add(mail.subject);
      expect(mail.html).toContain(`<html lang="${locale}">`);
      expect(mail.text).toContain(`https://alarobia.example/${locale}/password/reset#`);
      expect(mail.text, "clé de traduction manquante").not.toContain("mail.password");
    }
    expect(subjects.size).toBe(3);
  });

  it("échappe l'adresse dans le HTML et la laisse intacte dans le texte", () => {
    const mail = build("fr", "o'<b>brien@exemple.mg");
    expect(mail.html).toContain("o&#39;&lt;b&gt;brien@exemple.mg");
    expect(mail.html).not.toContain("<b>");
    expect(mail.text).toContain("o'<b>brien@exemple.mg");
    expect(mail.subject).not.toContain("brien");
  });

  it("fait répondre à la boutique quand une vraie adresse est connue", () => {
    expect(build("fr")).not.toHaveProperty("replyTo");
    expect(passwordMail({ email: "a@b.mg", token: "x", locale: "fr" }, { ...ctx, replyTo: "contact@boutique.mg" }).replyTo).toBe("contact@boutique.mg");
  });
});
