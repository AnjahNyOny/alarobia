import "server-only";
import { createHmac } from "node:crypto";
import { decodeJwt, jwtVerify, SignJWT } from "jose";
import { authSecret } from "./auth-secret";

/**
 * Jeton du lien « Mot de passe oublié ? », sans rien garder en base. Sa clé est tirée d'AUTH_SECRET et du mot de passe
 * haché du moment : dès que le mot de passe change, tous les liens émis avant meurent (usage unique). Cette clé n'est
 * jamais celle des sessions : un jeton ne peut servir de cookie, ni l'inverse.
 */
const AUDIENCE = "reset";
const ALG = "HS256";

export type ResetAccount = { id: string; passwordHash: string };

const keyFor = (passwordHash: string) => createHmac("sha256", authSecret()).update(`password-reset:${passwordHash}`).digest();

export function createResetToken(user: ResetAccount): Promise<string> {
  return new SignJWT().setProtectedHeader({ alg: ALG }).setSubject(user.id).setAudience(AUDIENCE).setIssuedAt().setExpirationTime("1h").sign(keyFor(user.passwordHash));
}

/** `sub` lu sans confiance : il ne sert qu'à trouver le compte dont la clé vérifiera la signature. */
function claimedId(token: string): string | null {
  try {
    return decodeJwt(token).sub || null;
  } catch {
    return null;
  }
}

/**
 * Compte désigné par le jeton, ou `null` pour toute anomalie (périmé, falsifié, déjà utilisé, compte disparu), sans dire
 * laquelle. Une base injoignable, elle, lève : le lien reste bon.
 */
export async function verifyResetToken(token: string, load: (id: string) => Promise<ResetAccount | null>): Promise<ResetAccount | null> {
  const id = claimedId(token);
  const user = id ? await load(id) : null;
  if (!user) return null;
  const key = keyFor(user.passwordHash);
  try {
    await jwtVerify(token, key, { algorithms: [ALG], audience: AUDIENCE });
    return user;
  } catch {
    return null;
  }
}
