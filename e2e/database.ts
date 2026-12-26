/**
 * Partie de la suite lancée par `scripts/e2e-parties.mjs` (1, 2, 3…), chacune avec sa base, son port et ses dossiers.
 * Sans la variable (npm run test:e2e), et pour la partie 1 : les noms habituels.
 */
const PARTIE = Number(process.env.E2E_PARTIE ?? "1");
const SUFFIXE = PARTIE > 1 ? `_${PARTIE}` : "";

export const E2E_PORT = 3099 + PARTIE;

/**
 * Base des tests navigateur, schéma `public`. Le serveur de test la reçoit par playwright.config.ts ; un test qui doit
 * y lire ou y écrire directement (une date fixée, par exemple) s'y connecte avec la même adresse.
 */
export const E2E_DATABASE_URL = `postgresql://mac@localhost:5432/alarobia_test${SUFFIXE}`;

/**
 * Dossier où le serveur de test écrit les e-mails, un fichier JSON par message (`MAIL_OUTBOX`, src/lib/mail/transport.ts),
 * relatif à la racine du dépôt. Vidé au démarrage du serveur (playwright.config.ts), relu par `readOutbox()` (helpers.ts).
 */
export const E2E_MAIL_OUTBOX = `.mail-outbox-e2e${SUFFIXE}`;

/** Dossier des fichiers envoyés pendant les tests (ignoré par git). */
export const E2E_UPLOADS = PARTIE > 1 ? `uploads-test/partie-${PARTIE}` : "uploads-test";
