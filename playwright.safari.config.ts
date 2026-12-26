import { defineConfig, devices } from "@playwright/test";
import principale from "./playwright.config";
import { E2E_PORT } from "./e2e/database";

/**
 * Les parcours du client rejoués dans WebKit, le moteur de Safari (iPhone et Mac). Demande une compilation de test
 * (`.next-e2e`, faite par `npm run test:e2e` ou `scripts/e2e-parties.mjs`) et `npx playwright install webkit`.
 *
 *   E2E_PARTIE=2 npx playwright test -c playwright.safari.config.ts
 *
 * WebKit n'est pas Safari : le clavier de l'iPhone, les barres du navigateur et le partage restent à essayer sur un
 * vrai téléphone. Écartés : les tests liés à Chrome (poids, protocole CDP), au back-office ou à l'adresse du site, et
 * ceux du clavier : par défaut, la touche Tab de Safari saute les boutons et les liens (réglage du Mac, pas du site).
 */
const HTTPS = E2E_PORT + 343;
const serveur = principale.webServer as Extract<typeof principale.webServer, { command?: string }>;

export default defineConfig({
  ...principale,
  grepInvert: /au clavier/,
  use: { ...principale.use, channel: undefined, baseURL: `https://localhost:${HTTPS}`, ignoreHTTPSErrors: true },
  projects: [
    {
      name: "mac",
      use: { browserName: "webkit", viewport: { width: 1440, height: 900 } },
      testMatch: /(\/|^)(accueil|achat|catalogue|commande|fiche|langues|paiement|parcours|personnalisation|tailles)\.spec\.ts$/,
    },
    {
      name: "iphone",
      use: { ...devices["iPhone 13"], browserName: "webkit" },
      testMatch: /(mobile-(accessibilite|accueil|catalogue|commande|fiche|montants|offrir-mercredi)|parcours-mobile)\.spec\.ts$/,
    },
  ],
  webServer: [serveur, { command: `node e2e/relais-https.mjs ${HTTPS} ${E2E_PORT}`, port: HTTPS, reuseExistingServer: false }],
});
