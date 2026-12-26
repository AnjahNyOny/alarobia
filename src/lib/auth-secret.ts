import "server-only";

/** AUTH_SECRET, lu et contrôlé en un seul endroit : signature des sessions, clés des liens de réinitialisation. */
export function authSecret(): Uint8Array {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET manquant ou trop court (voir .env.example)");
  return new TextEncoder().encode(value);
}
