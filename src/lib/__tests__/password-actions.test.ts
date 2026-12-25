import bcrypt from "bcryptjs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { createTestDatabase } from "@/test/database";
import type { MailMessage } from "../mail/transport";
import { requestPasswordReset, resetPassword } from "@/actions/password";
import { createResetToken } from "../password-reset";

/*
 * « Mot de passe oublié ? », contre une vraie base (schéma temporaire). L'envoi est simulé et `after()` différé jusqu'à
 * `flush()` : la réponse part avant toute recherche du compte, elle ne peut donc rien révéler.
 */
const test = vi.hoisted(() => ({ db: null as Db | null, locale: "fr", ip: "", later: [] as (() => unknown)[] }));
const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn<(message: MailMessage) => Promise<boolean>>() }));

vi.mock("../db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db")>()),
  get db() {
    return test.db;
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": test.ip }) }));
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), after: (task: () => unknown) => void test.later.push(task) }));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns?: string) => (key: string) => `${ns}.${key}`, getLocale: async () => test.locale }));
vi.mock("@/i18n/server", () => ({
  redirectTo: async (href: string) => {
    throw new Error(`REDIRECT ${href}`);
  },
}));
vi.mock("../mail/transport", async (importOriginal) => ({ ...(await importOriginal<typeof import("../mail/transport")>()), sendMail }));

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let n = 0;

beforeAll(() => {
  database = createTestDatabase("mot_de_passe");
  db = test.db = database.db;
}, 60_000);
afterAll(() => database?.drop());

beforeEach(() => {
  sendMail.mockReset().mockResolvedValue(true);
  test.later = [];
  test.locale = "fr";
  nextIp();
  vi.stubEnv("AUTH_SECRET", "s".repeat(40));
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://alarobia.example");
});

/** Une adresse IP par besoin : les limites d'un test ne gênent pas les autres. */
const nextIp = () => void (test.ip = `203.0.113.${++n}`);
async function flush() {
  await Promise.all(test.later.splice(0).map((task) => task()));
}
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const ask = (email: string) => requestPasswordReset({}, form({ email }));
const reset = (token: string, password = "nouveau-mdp") => resetPassword({}, form({ token, password }));
const OLD = bcrypt.hashSync("ancien-mdp", 4);
const account = (extra: { role?: string } = {}) => db.user.create({ data: { email: `client${++n}@exemple.mg`, name: "Rakoto", passwordHash: OLD, ...extra } });
const hashOf = async (id: string) => (await db.user.findUniqueOrThrow({ where: { id } })).passwordHash;

const SENT = { ok: true, message: "notices.passwordLinkSent" };
const EXPIRED = { error: "errors.resetLinkInvalid", expired: true };
const DONE = "REDIRECT /login?reset=1";

describe("requestPasswordReset", () => {
  it("compte connu ou non : même réponse, et rien n'est cherché ni envoyé avant elle", async () => {
    const user = await account();
    const find = vi.spyOn(db.user, "findUnique");
    const known = await ask(user.email);
    const unknown = await ask("personne@exemple.mg");
    expect(known).toEqual(SENT);
    expect(unknown).toEqual(known);
    expect(find).not.toHaveBeenCalled();
    find.mockRestore();
    expect(sendMail).not.toHaveBeenCalled();
    await flush();
    expect(sendMail.mock.calls.map(([mail]) => mail.to)).toEqual([user.email]);
  });

  it("le lien reçu, dans la langue de la page, change le mot de passe ; l'adresse se tape avec des majuscules", async () => {
    const user = await account();
    test.locale = "mg";
    await ask(` ${user.email.toUpperCase()} `);
    await flush();
    const token = sendMail.mock.calls[0][0].text.match(/https:\/\/alarobia\.example\/mg\/password\/reset#(\S+)/)![1];
    await expect(reset(token)).rejects.toThrow(DONE);
    expect(await bcrypt.compare("nouveau-mdp", await hashOf(user.id))).toBe(true);
  });

  it("adresse mal écrite : erreur sur le champ, rien ne part", async () => {
    expect(await ask("pas-une-adresse")).toEqual({ error: "errors.formInvalid", fieldErrors: { email: "errors.emailInvalid" } });
    expect(test.later).toHaveLength(0);
  });

  it("trois demandes par e-mail et par heure, d'où qu'elles viennent, avec ou sans compte", async () => {
    const user = await account();
    for (const email of [user.email, `inconnu${++n}@exemple.mg`]) {
      for (let i = 0; i < 3; i++) {
        nextIp();
        expect(await ask(email), email).toEqual(SENT);
      }
      nextIp();
      expect(await ask(email), email).toEqual({ error: "errors.rateLimited" });
    }
    await flush();
    expect(sendMail).toHaveBeenCalledTimes(3);
  });

  it("vingt demandes par adresse IP et par heure", async () => {
    for (let i = 0; i < 20; i++) expect(await ask(`ip${i}-${n}@exemple.mg`)).toEqual(SENT);
    expect(await ask(`ip20-${n}@exemple.mg`)).toEqual({ error: "errors.rateLimited" });
  });

  it("envoi qui lève : rien ne remonte, le journal ne cite ni l'adresse ni le jeton", async () => {
    const user = await account();
    sendMail.mockImplementationOnce(async (mail) => {
      throw new Error(`refusé pour ${mail.to}`);
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ask(user.email)).toEqual(SENT);
    await expect(flush()).resolves.toBeUndefined();
    const logged = error.mock.calls.flat().map(String).join("\n");
    error.mockRestore();
    expect(logged).toContain("[mail]");
    expect(logged).not.toContain(user.email);
    expect(logged).not.toContain("eyJ");
  });
});

describe("resetPassword", () => {
  it("un lien ne sert qu'une fois, et un lien plus ancien meurt avec lui", async () => {
    const user = await account();
    const [first, second] = [await createResetToken(user), await createResetToken(user)];
    await expect(reset(first)).rejects.toThrow(DONE);
    const changed = await hashOf(user.id);
    expect(await reset(first, "encore-un-autre")).toEqual(EXPIRED);
    expect(await reset(second, "encore-un-autre")).toEqual(EXPIRED);
    expect(await hashOf(user.id)).toBe(changed);
  });

  it("deux envois simultanés : un seul gagne, l'autre reçoit « lien périmé »", async () => {
    const user = await account();
    const token = await createResetToken(user);
    const passwords = ["premier-mdp", "second-mdp"];
    const results = await Promise.allSettled(passwords.map((p) => reset(token, p)));
    const won = results.findIndex((r) => r.status === "rejected" && String(r.reason).includes(DONE));
    expect(won).toBeGreaterThanOrEqual(0);
    expect(results[1 - won]).toEqual({ status: "fulfilled", value: EXPIRED });
    expect(await bcrypt.compare(passwords[won], await hashOf(user.id))).toBe(true);
  });

  it("mot de passe trop court : erreur sur le champ, et le lien sert encore", async () => {
    const user = await account();
    const token = await createResetToken(user);
    expect(await reset(token, "court")).toEqual({ error: "errors.formInvalid", fieldErrors: { password: "errors.passwordMin" } });
    await expect(reset(token)).rejects.toThrow(DONE);
  });

  it("même parcours pour un compte ADMIN, sans toucher à son rôle", async () => {
    const admin = await account({ role: "ADMIN" });
    await expect(reset(await createResetToken(admin))).rejects.toThrow(DONE);
    expect((await db.user.findUniqueOrThrow({ where: { id: admin.id } })).role).toBe("ADMIN");
  });

  it("vingt jetons refusés par adresse IP et par quart d'heure, puis même un bon jeton attend", async () => {
    const user = await account();
    for (let i = 0; i < 20; i++) expect(await reset("faux.jeton.ici")).toEqual(EXPIRED);
    const token = await createResetToken(user);
    expect(await reset(token)).toEqual({ error: "errors.rateLimited" });
    nextIp();
    await expect(reset(token)).rejects.toThrow(DONE);
  });

  it("jeton absent : même réponse qu'un lien périmé", async () => {
    expect(await resetPassword({}, form({ password: "nouveau-mdp" }))).toEqual(EXPIRED);
  });
});
