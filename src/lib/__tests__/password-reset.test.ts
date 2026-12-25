import { NextRequest } from "next/server";
import { decodeJwt, SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Jeton du lien « Mot de passe oublié ? » : une heure, un seul usage (sa clé dépend du mot de passe en place), et jamais
 * interchangeable avec un cookie de session, ni dans un sens ni dans l'autre.
 */
const test = vi.hoisted(() => ({ cookie: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (test.cookie ? { value: test.cookie } : undefined), set: (_: string, value: string) => void (test.cookie = value), delete: vi.fn() }),
}));
vi.mock("@/i18n/server", () => ({ redirectTo: vi.fn() }));
vi.mock("../db", () => ({ db: { user: { findUnique: async () => ({ id: "u1", role: "ADMIN" }) } } }));
// La langue n'est pas en cause ici : seul compte le refus ou le passage du proxy.
vi.mock("next-intl/middleware", () => ({ default: () => () => new Response("passe") }));

import { createSession, getUser } from "../auth";
import { createResetToken, verifyResetToken } from "../password-reset";
import { proxy } from "@/proxy";

const user = { id: "u1", passwordHash: "$2b$12$ancien" };
const load = (...users: { id: string; passwordHash: string }[]) => async (id: string) => users.find((u) => u.id === id) ?? null;

beforeEach(() => {
  test.cookie = undefined;
  vi.stubEnv("AUTH_SECRET", "s".repeat(40));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("jeton de réinitialisation", () => {
  it("désigne le compte pour lequel il a été émis", async () => {
    expect(await verifyResetToken(await createResetToken(user), load(user))).toEqual(user);
  });

  it("vaut encore à 59 minutes, plus à 61", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00Z") });
    const token = await createResetToken(user);
    vi.setSystemTime(new Date("2026-12-25T10:59:00Z"));
    expect(await verifyResetToken(token, load(user))).toEqual(user);
    vi.setSystemTime(new Date("2026-12-25T11:01:00Z"));
    expect(await verifyResetToken(token, load(user))).toBeNull();
  });

  it("meurt dès que le mot de passe change, comme tous ceux émis avant", async () => {
    const tokens = [await createResetToken(user), await createResetToken(user)];
    const changed = { ...user, passwordHash: "$2b$12$nouveau" };
    for (const token of tokens) expect(await verifyResetToken(token, load(changed))).toBeNull();
  });

  it("falsifié pour viser un autre compte : refusé", async () => {
    const other = { id: "u2", passwordHash: "$2b$12$autre" };
    const [header, , signature] = (await createResetToken(user)).split(".");
    const payload = Buffer.from(JSON.stringify({ sub: "u2", aud: "reset", exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
    expect(await verifyResetToken(`${header}.${payload}.${signature}`, load(user, other))).toBeNull();
  });

  it("deux comptes au même mot de passe haché : le jeton ne vaut que pour le sien", async () => {
    const twin = { ...user, id: "u2" };
    expect((await verifyResetToken(await createResetToken(user), load(user, twin)))?.id).toBe("u1");
  });

  it("compte supprimé, jeton vide ou illisible : refusé sans lever", async () => {
    expect(await verifyResetToken(await createResetToken(user), load())).toBeNull();
    for (const token of ["", "abc", "a.b.c", "null"]) expect(await verifyResetToken(token, load(user)), token).toBeNull();
  });

  it("émis sous un autre AUTH_SECRET : refusé", async () => {
    const token = await createResetToken(user);
    vi.stubEnv("AUTH_SECRET", "z".repeat(40));
    expect(await verifyResetToken(token, load(user))).toBeNull();
  });

  it("une base en panne n'est pas un lien périmé : l'erreur remonte", async () => {
    const token = await createResetToken(user);
    await expect(verifyResetToken(token, async () => Promise.reject(new Error("base injoignable")))).rejects.toThrow("base injoignable");
  });

  it("ne contient ni l'e-mail ni le mot de passe haché", async () => {
    expect(Object.keys(decodeJwt(await createResetToken(user))).sort()).toEqual(["aud", "exp", "iat", "sub"]);
  });
});

describe("jeton et session ne se remplacent pas", () => {
  const admin = () => new NextRequest("https://alarobia.example/fr/admin", { headers: { cookie: `session=${test.cookie}` } });

  it("un cookie de session n'ouvre pas la réinitialisation, même avec l'audience du jeton", async () => {
    await createSession("u1", "ADMIN");
    expect(await verifyResetToken(test.cookie!, load(user))).toBeNull();
    const signedLikeSession = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("u1").setAudience("reset").setExpirationTime("1h").sign(new TextEncoder().encode("s".repeat(40)));
    expect(await verifyResetToken(signedLikeSession, load(user))).toBeNull();
  });

  it("un jeton mis dans le cookie de session n'ouvre ni getUser ni le proxy", async () => {
    // Témoin : une vraie session passe les deux.
    await createSession("u1", "ADMIN");
    expect(await getUser()).toMatchObject({ id: "u1" });
    expect((await proxy(admin())).status).toBe(200);

    test.cookie = await createResetToken(user);
    expect(await getUser()).toBeNull();
    const refused = await proxy(admin());
    expect(refused.headers.get("location")).toBe("https://alarobia.example/fr/login?next=%2Fadmin");
  });
});
