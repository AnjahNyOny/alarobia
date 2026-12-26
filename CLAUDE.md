# Alarobia — boutique en ligne

Plateforme e-commerce pour Madagascar, spécialiste de l'objet personnalisé (décidé le 09/12/2026) : le client y met son prénom, sa photo ou sa phrase et voit l'objet avant de payer. Le reste du catalogue vient en complément (catalogue libre : le propriétaire doit pouvoir y vendre ce qu'il veut). Interface en français, anglais et malgache. Clients à Madagascar d'abord, diaspora ensuite.

« Alarobia » signifie mercredi en malgache. Le projet a d'abord été construit sous le nom provisoire « Sève » (boutique généraliste en français, en euros) ; il est en cours de refonte.

**Avant de coder, lire [PLAN.md](PLAN.md) et [PROGRESS.md](PROGRESS.md).** Le plan dit quoi faire et dans quel ordre ; le suivi dit où on en est. Ce fichier décrit les règles qui valent pour tout le projet. Pour reprendre après une pause ou sur une autre machine, commencer par [REPRENDRE.md](REPRENDRE.md) ; les choix du propriétaire sur la refonte sont dans [docs/redesign/decisions.md](docs/redesign/decisions.md).

## Façon de travailler

1. Prendre la prochaine tâche non cochée de `PROGRESS.md`, dans l'ordre des phases de `PLAN.md`.
2. Charger le skill qui correspond (tableau ci-dessous) avant d'écrire du code.
3. Écrire le test d'abord quand la tâche porte sur de la logique (prix, panier, traductions, validation).
4. Vérifier pour de bon avant de dire que c'est fait : `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, puis le parcours navigateur et des captures d'écran pour tout changement visible.
5. Mettre à jour `PROGRESS.md` : cocher la tâche, noter ce qui a été vérifié et toute décision prise.
6. Committer chaque tâche finie et vérifiée, un commit par tâche (autorisé par le propriétaire le 16/11/2026). Envois sur GitHub (autorisé par le propriétaire le 19/11/2026) : la branche `preview` peut recevoir les lots vérifiés sans lui demander (déploiement de branche Netlify, 0 crédit, une fois la tâche 7.6 en place) ; `main` seulement à sa demande, car chaque envoi qui touche au site le met en ligne et coûte 15 crédits.

Le propriétaire a rejeté une première version jugée « comme tous les sites e-commerce ». Une demande explicite d'outil ou de méthode (un skill, une bibliothèque) se suit telle quelle ; si c'est impossible, le dire tout de suite plutôt que de substituer autre chose.

## Délégation aux sous-agents

La session principale (Fable ou Opus) est l'architecte. Elle lit le plan, découpe la tâche, rédige les consignes, relit les résultats et tient `PROGRESS.md`. Les tâches de développement partent chez le sous-agent du niveau qui convient, et toutes les vérifications chez `verificateur`. Cette section vaut demande explicite du propriétaire de lancer des sous-agents.

L'architecte peut modifier le code lui-même (autorisé par le propriétaire le 16/11/2026) quand c'est plus court que de rédiger une consigne : correctif de quelques lignes déjà diagnostiqué, retouche après relecture d'un diff ou d'une capture, fichier qu'il vient de lire. Une tâche entière du plan, ou un bug dont la cause reste à trouver, part toujours chez `developpeur`. Ses modifications passent par `verificateur` comme celles d'un sous-agent, et il ne modifie pas des fichiers qu'un sous-agent est en train d'écrire.

| Sous-agent (`.claude/agents/`) | Modèle | Ce qu'on lui confie |
| --- | --- | --- |
| `developpeur` | Opus | Tâche complète qui demande du jugement : nouvelle logique, action serveur, composant d'interface, bug dont la cause reste à trouver. |
| `executant` | Sonnet | Changement court et entièrement spécifié : clés de traduction, même retouche dans plusieurs fichiers, test d'une fonction existante, correctif déjà diagnostiqué. |
| `verificateur` | Haiku | Lancer lint, types, tests, build, tests navigateur, captures d'écran, et rapporter. Ne modifie rien. |
| `Explore` (intégré) | — | Chercher dans le code quand la réponse demande de parcourir beaucoup de fichiers. |

Ce qui reste chez l'architecte : le découpage, les choix d'architecture et de schéma, la direction visuelle et la critique sur capture d'écran, la relecture des diffs, `PROGRESS.md`, les commits.

- **Consigne complète.** Un sous-agent part de zéro et ne voit pas la conversation. Lui donner le but et à quoi il sert, les fichiers concernés, ce qui est déjà décidé ou écarté, le critère de fin, ce qu'il ne doit pas toucher, et la forme du rapport attendu.
- **Un seul sous-agent qui écrit à la fois**, sauf si les fichiers sont clairement disjoints. Un seul `build` ou `test:e2e` à la fois (port 3100, base `alarobia_test`).
- **Un rapport n'est pas une preuve.** Relire le `git diff` de chaque sous-agent, puis faire passer `verificateur`, avant de cocher la tâche.
- **Changer de niveau plutôt qu'insister.** Si un `executant` signale que la tâche dépasse sa consigne, la confier à `developpeur` avec ce qu'il a trouvé.
- Les sous-agents ne committent pas et ne touchent ni à `PROGRESS.md`, ni à `PLAN.md`, ni à ce fichier.

## Skills installés (`.claude/skills/`)

| Skill | Source | Quand le charger |
| --- | --- | --- |
| `frontend-design` | anthropics/skills | Toute création ou retouche d'interface. Suivre sa méthode : plan, relecture contre les clichés, construction, critique sur capture d'écran. |
| `writing-plans` | obra/superpowers | Avant de détailler une phase du plan ou d'en ajouter une. |
| `test-driven-development` | obra/superpowers | Toute nouvelle logique ou correction de bug. |
| `systematic-debugging` | obra/superpowers | Tout bug ou comportement inattendu : chercher la cause avant de corriger. |
| `verification-before-completion` | obra/superpowers | Avant d'annoncer qu'une tâche est finie. |
| `webapp-testing` | anthropics/skills | Référence pour les tests navigateur (le projet utilise Playwright en Node, pas en Python). |
| `post-reseaux` | projet (28/11/2026) | Posts des réseaux sociaux : sujets, fichier JSON, fabrication des visuels, relecture, lignes du Sheet. |

Versions copiées le 13/11/2026 : `obra/superpowers@22f0b46` (MIT), `anthropics/skills@2c5958e` (Apache 2.0). Lire le contenu d'un skill tiers avant de l'ajouter.

## Commandes

```bash
brew services start postgresql@17   # PostgreSQL 17 local : bases alarobia (dev) et alarobia_test (tests)
npm run dev -- -p 3001   # le port 3000 est souvent pris par un autre projet du propriétaire
npm run build && npm run start
npm run lint
npx tsc --noEmit
npm test                 # tests unitaires (Vitest)
npm run test:e2e         # tests navigateur (Playwright) : compile en production sur le port 3100, base alarobia_test
node scripts/e2e-parties.mjs   # la même suite en 3 parties parallèles : une compilation, ports 3100 à 3102, bases alarobia_test, _2 et _3
E2E_PARTIE=2 npx playwright test -c playwright.safari.config.ts   # parcours du client dans WebKit (Safari), sur la dernière compilation de test ; `npx playwright install webkit` une fois
PROD_URL=https://… PROD_ADMIN_EMAIL=… PROD_ADMIN_PASSWORD=… npm run test:prod   # contrôle du site en ligne (e2e/production.spec.ts), aucun serveur lancé
npm run db:reset         # recrée la base et recharge les données de démonstration (efface tout)
npm run db:seed
node --env-file=.env.secrets.local prisma/init-production.mjs   # une seule fois, sur la base de production neuve (refuse sinon)
node scripts/creations.mjs [filtre] # refabrique les images de public/creations après un changement du moteur
node scripts/poids-pages.mjs        # poids transféré des pages, contre un serveur de production (lire l'en-tête)
node scripts/mesure-telephone.mjs   # temps en 3G lente sur téléphone ralenti (FCP, LCP, CLS, hydratation)
```

Comptes de démonstration : `admin@alarobia.example` / `admin1234`, `client@alarobia.example` / `client1234`. Adresses : `/fr/admin`, `/fr/login`.

## Architecture

Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind v4, shadcn/ui sur Base UI, Prisma + PostgreSQL (Homebrew en local, Neon en production), Zod.

```
prisma/schema.prisma     modèle de données (statuts en chaînes, pas d'enum)
prisma/migrations/       migrations appliquées en production (prisma migrate deploy)
prisma/seed.mjs          données de démonstration, déterministes
prisma/write-catalog.mjs zones, rayons et produits de catalog.mjs, écrits pour seed.mjs et init-production.mjs (aucun tirage aléatoire dedans)
prisma/init-production.mjs  données de départ de la production : réglages sans Mobile Money, catalogue en brouillon sauf la tasse, compte admin
netlify.toml             compilation Netlify : migrations puis next build
src/actions/             actions serveur : toute écriture en base passe par ici
src/lib/                 db, auth (JWT en cookie), cart (cookie), pricing, promo (code consommé sous condition), schemas Zod, format, localize (repli sur le français), address (provinces, téléphone), shipping (zones, dates promises), customization (dessin d'un client), upload (contrôle des images envoyées), storage (seul module qui lit ou écrit les envois : disque en local, Netlify Blobs en ligne), cleanup (nettoyage des personnalisations abandonnées), cron-auth (secret des routes /api/cron/…), rate-limit (limites de débit, en mémoire), seo (canonique, hreflang), stock (réservation à la commande, remise en stock)
src/lib/etabli/          L'établi : état de l'écran (atelier), produit vu par l'outil (produit), prix (prix), surface de fil (fil, glyphes), copie figée d'une commande (commande), résumé (resume) ; fonctions pures, testées
src/components/etabli/   écran de L'établi : scène, panneaux, relecture, fichiers envoyés (fabriquer), chargé à part (a-part)
src/lib/customizer/      zones de l'ancien outil, pour lire les commandes passées avant L'établi
src/lib/creations/       moteur des créations : objets, dessins, prénom, tracé sur canevas, images fabriquées à l'avance
src/components/creations/  un objet personnalisé (Creation), le harona, le prénom partagé de la page
src/components/home/     sections de l'accueil
src/components/ui/       shadcn/ui
src/components/store/    boutique
src/components/admin/    back-office
src/app/[locale]/(store)/  pages publiques et espace client
src/app/[locale]/admin/    back-office (rôle ADMIN)
src/i18n/                routage par langue, navigation, fusion des messages
messages/                textes de l'interface : fr.json (socle), en.json, mg.json
src/app/globals.css      jetons de design, polices de remplacement calibrées
src/app/fonts/           Archivo réduite aux graisses et largeurs du site (scripts/police-archivo.py)
assets/fonts/            Archivo en instances fixes pour l'image de partage (satori), licence OFL
uploads/                 fichiers envoyés en local (Netlify Blobs en ligne), servis par src/app/uploads/[name]/route.ts
.github/workflows/       nettoyage quotidien : appelle /api/cron/nettoyage avec CRON_SECRET
e2e/                     tests navigateur ; parcours complets dans les trois langues : parcours*.spec.ts, étapes dans parcours.ts
scripts/                 mesures (poids, 3G, hydratation), icône, police
```

## Règles de code

- **Argent** : entiers en unités mineures (centimes), jamais de flottants. Les totaux sont toujours recalculés côté serveur ; le cookie du panier ne contient que des identifiants et des quantités.
- **Autorisations** : chaque action serveur revérifie la session (`requireUser`, `requireAdmin`). Le proxy (`src/proxy.ts`, l'ancien middleware) n'est qu'un premier filtre. Toute lecture d'une commande filtre sur son propriétaire.
- **Stock** : décrément conditionnel dans une transaction (`stock >= quantité`).
- **Validation** : Zod sur toute entrée, messages d'erreur rattachés au champ.
- **Formulaires** : utiliser `<Form>` de `src/components/form.tsx`, pas `<form action>`. React 19 vide les champs après une action ; `<Form>` conserve la saisie en cas d'erreur.
- **Navigation** : importer `Link`, `useRouter`, `usePathname` depuis `@/i18n/navigation` (jamais `next/link`), et rediriger côté serveur avec `redirectTo` de `@/i18n/server`. Les chemins s'écrivent sans préfixe de langue.
- **Boutons-liens** : `buttonVariants()` passe par `cn` pour que la variante remplace bien les classes de base. Ne pas appeler `cva` directement.
- **Fichiers envoyés** : nom généré côté serveur, type et taille contrôlés (4 Mo au plus : une fonction Netlify refuse une requête de plus de 6 Mo, Base64 compris), jamais de chemin fourni par le client. Toute lecture ou écriture passe par `src/lib/storage.ts`, jamais par `node:fs` : en ligne, le disque d'une fonction ne dure pas et le fichier serait perdu sans bruit.
- **Textes** : aucun texte en dur dans les composants une fois la phase 1 faite ; tout passe par les fichiers de messages, dans les trois langues.

## Règles de design

Identité voulue : l'étal du marché malgache qui grave, brode ou imprime un nom, en ligne. Moderne, minimaliste mais original, qui ose ; pas une boutique « lifestyle » internationale. Direction choisie le 24/12/2026 : « le harona qu'on remplit », panier tressé dessiné à plat, aplats lilas, jaune, noir et couleurs vives, objets détourés sans carte. Les maquettes validées (captures dans `docs/redesign/maquettes/`, une par écran, ordinateur et téléphone) font référence pour chaque page ; le brief est dans `docs/redesign/brief.md`.

À ne pas refaire, ce sont les signes d'un design générique relevés par le skill `frontend-design` et présents dans la première version :

- fond crème avec titre en serif contrasté et accent terre cuite ;
- un seul mot du titre en italique ou en couleur ;
- petits libellés en majuscules espacées au-dessus des titres ;
- numérotation 01 / 02 / 03 sur un contenu qui n'est pas une séquence ;
- métadonnées séparées par des points médians, flèches collées aux liens ;
- même rayon, même ombre et même effet de survol sur toutes les cartes ;
- animations d'apparition sur chaque section.

Une seule audace par page, le reste sobre. Plancher de qualité non négociable : mobile, focus clavier visible, `prefers-reduced-motion`, contrastes lisibles.

## Pièges connus

- **Ne jamais utiliser `pkill -f "next dev"`** : cela tuerait aussi les autres serveurs Next du propriétaire. Cibler le port : `lsof -ti tcp:3001 -sTCP:LISTEN`.
- **Ne pas attendre un processus avec `until ! pgrep -f "…"`** : la boucle contient la chaîne cherchée, `pgrep -f` la trouve elle-même et elle ne s'arrête jamais (cinq boucles restées 3 h le 25/11/2026). Lancer la commande longue avec `run_in_background` et attendre sa notification, ou attendre la libération du port (`until ! lsof -ti tcp:3100 -sTCP:LISTEN; do sleep 5; done`).
- **Node** : la machine a Node 21 par défaut (fin de vie), le projet demande Node 22 (`.nvmrc`). Avant toute commande : `nvm use`, ou préfixer le `PATH` avec `~/.nvm/versions/node/v22.16.0/bin`.
- **Turbopack en dev** peut ignorer des fichiers créés pendant qu'il tourne (404 sur une page qui existe, erreurs d'hydratation fantômes). Redémarrer le serveur et supprimer `.next` avant de conclure à un bug.
- **Erreurs d'hydratation (#418) : ne pas redescendre sous Next 16.** Sous Next 15.5, React démarrait parfois l'hydratation avant d'avoir reçu toutes les données d'un composant serveur asynchrone, et se décalait par rapport au HTML : erreur intermittente, uniquement avec le JavaScript en cache, jusqu'à 25 % des chargements sous charge. Next 16 corrige le défaut (0 erreur sur 2 400 chargements). Le banc d'essai est dans le dépôt : `node scripts/stress-hydratation.mjs http://localhost:3100 /fr/help 600` contre un serveur de production. Deux précautions prises pendant l'enquête sont conservées : la mise en page charge ses données une seule fois (`loadShell`) au lieu d'avoir plusieurs composants asynchrones côte à côte, et les boutons de menu ont un `id` fixe.
- **Prisma refuse `db push --force-reset` lancé par un agent.** C'est voulu. Pour repartir de zéro, `npm run db:seed` vide et remplit les tables ; `npm run db:reset` est à lancer par le propriétaire.
- **Débordement horizontal** : dans un test en émulation mobile, comparer `scrollWidth` à `clientWidth` (`innerWidth` s'élargit avec le contenu et masque le défaut). Deux causes déjà rencontrées : une colonne de grille ou un `fieldset` sans `min-w-0`, et un `sr-only` dans un conteneur `overflow-x-auto` qui n'est pas `relative`.
- **Montants** : colonnes en entiers 32 bits, plafond `MAX_ORDER_CENTS` (20 000 000 Ar), défini dans `src/lib/constants.ts` et réexporté par `src/lib/pricing.ts`.
- **Dates de livraison** : partir de `madagascarTime()` (`src/lib/shipping.ts`), jamais de `new Date()` seul : le serveur peut tourner dans un autre fuseau.
- **Crédits Netlify** : chaque mise en ligne réussie coûte 15 crédits sur 300 par mois (au-delà, site en pause). On n'envoie sur GitHub que des lots finis et vérifiés. La clé `ignore` de `netlify.toml` annule la compilation d'un envoi qui ne touche que les `.md` de la racine, `docs/`, `e2e/`, `.claude/`, `.github/`, `playwright*.config.ts` ou `scripts/` : un fichier lu par la compilation ne doit pas aller dans ces dossiers.
- **Adresses de production** : jamais dans `.env`, `.env.local` ni `.env.production(.local)`, que Next charge à la compilation (une compilation locale viserait la base réelle). Le propriétaire les range dans `.env.secrets.local` (ignoré par git, lu seulement par `--env-file`).
- **Moteur de Prisma** : `binaryTargets` garde `rhel-openssl-3.0.x` (fonctions Netlify sous Amazon Linux). Sans lui, la compilation réussit mais toute page qui lit la base échoue en ligne.
- **Schéma Prisma** : `db push` en local et dans les tests ; en production, `prisma migrate deploy` applique `prisma/migrations/`. Tout changement de schéma demande sa migration (`prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url <schéma temporaire de alarobia_test> --script`), sinon `migrations.test.ts` échoue. La base de production contient de vraies commandes : ajouter des colonnes avec une valeur par défaut, ne jamais en supprimer une remplie sans migration de données.
- **Nom des migrations** : Prisma les applique par ordre alphabétique, `10_…` passerait avant `2_…`. Après `9_reglages_produits`, continuer avec `9a_…`, `9b_…`.
- **Cases de stock** (`ProductVariant`) : une taille dans une couleur. `label` vide pour un objet sans taille, `color` vide quand le stock n'est pas suivi par couleur ; une même taille revient donc sur plusieurs lignes. Passer par `sizesOf`, `colorsOf`, `findVariant` (`src/lib/variants.ts`) et `src/lib/variant-choice.ts`.
- **PostgreSQL** : `contains` respecte la casse, une recherche passe toujours `mode: "insensitive"`. Une transaction qui écrit plusieurs produits les prend dans l'ordre des identifiants (`src/lib/stock.ts`), sinon deux commandes croisées s'interbloquent (`40P01`). Un test unitaire qui a besoin d'une base prend un schéma temporaire avec `createTestDatabase()` (`src/test/database.ts`). Tout client Prisma se crée par `createDb()` (`src/lib/db.ts`), et une fonction qui reçoit une transaction prend `tx: Tx`. `createDb()` applique l'extension `nulSafe` (`src/lib/nul.ts`) : PostgreSQL refuse le caractère nul dans un texte (erreur 500 sinon), l'extension le retire des arguments de toutes les requêtes. Les requêtes brutes (`$queryRaw`) n'en profitent pas.
- **Constante exportée d'un fichier `"use client"`** : importée dans un composant serveur, elle arrive sous forme de référence, pas de valeur, et toute comparaison échoue en silence. Les valeurs lues des deux côtés vont dans `src/lib/` (exemple : `src/lib/creations/prenom.ts`).
- **Polices** : ne pas redéclarer Archivo avec `next/font` dans un second fichier, le navigateur la téléchargerait deux fois (57 ko). La personnalisation lit son nom dans la variable CSS `--font-archivo`.
- **Polices de remplacement** (`globals.css`, familles « Archivo Fallback » sur Arial et « Archivo Fallback Roboto » pour Android) : une face par largeur employée (100, 80, 78 %), `size-adjust` mesuré sur les textes du site. Elles évitent tout décalage pendant le chargement d'Archivo (CLS 0). Une nouvelle largeur (`font-stretch`) dans un utilitaire demande sa face dans les deux familles : `fallback-font.test.ts` échoue sinon. Côté Android, `RobotoStatic-Regular` doit rester la première source : Chrome resserre la Roboto variable par son axe `wdth`.
- **Deux feuilles de style** : la boutique charge `boutique.css` (sans les classes propres à l'administration), le back-office y ajoute `admin.css`. Les règles communes s'écrivent dans `globals.css`, importée par les deux. Une classe employée seulement dans `components/admin` ou `app/[locale]/admin` n'existe pas dans la boutique.
- **CSS écrite dans le HTML** (`experimental.inlineCss`, `next.config.ts`) : seule la feuille de la route l'est. Une règle importée seulement par un composant chargé par `next/dynamic` (une police `next/font` par exemple) revient en `<link rel="stylesheet">` et retarde l'affichage de 2 s en 3G : l'importer aussi depuis la page. `e2e/performance.spec.ts` le contrôle, avec les budgets de poids.
- **L'établi se charge à part** : `fiche.tsx` passe par `a-part.tsx` (`next/dynamic` dans un composant client). L'importer directement depuis la page alourdirait toutes les fiches simples : `next/dynamic` posé dans un composant serveur ne sépare rien. Le moteur des créations, lui, s'importe par `import()`.
- **Prix d'une broderie** : le navigateur et le serveur mesurent le fil avec le même calcul (`src/lib/etabli/fil.ts`), sans canevas ni police, à partir de tables de contours (`glyphes/`, fabriquées par `scripts/glyphes.mjs`). Tout changement de `dessinerCalque` ou `boiteTexte` (`creations/moteur.ts`), ou d'une police, se reporte là, sinon le prix ne suit plus le dessin. Côté client, attendre `chargerGlyphes` ; côté serveur, passer par `prix-serveur.ts`.
- **Polices de L'établi dans Safari** : la feuille de Google est annoncée chargée avant que ses polices soient connues, `document.fonts.load` rend alors une liste vide. Passer par `facesPretes` (`src/lib/creations/polices.ts`), qui redemande.
- **Créations (`Customization.format`)** : 2 pour L'établi (`src/lib/creations/format.ts`), 1 pour l'ancien outil, qu'on n'écrit plus mais que paniers et commandes relisent. Un nouveau champ qui cite un fichier envoyé doit être connu de `src/lib/cleanup.ts`, sinon le nettoyage efface la photo d'un client.
- **L'établi et les tests** : la photo du serveur est là avant le moteur ; un test attend `attendrePeint` (`e2e/etabli.ts`) avant d'agir.
- **Tests navigateur** :
  - le projet `mobile` (Pixel 7) ne prend que les fichiers dont le nom contient `mobile`, le projet `ordinateur` les ignore ;
  - toute la suite partage une adresse (`::1`) pour les limites de débit : marge la plus faible, 30 échecs de connexion par 15 min. Un test qui en provoque beaucoup envoie son propre `x-forwarded-for` ;
  - WebKit : pas de `page.route` (même sans rien modifier, il vide par moments le corps des envois de fichiers) ; `adressePropre` ne fait rien dans Safari, le relais `e2e/relais-https.mjs` donne les adresses. HTTPS obligatoire : Safari refuse les cookies `Secure` sur http://localhost ;
  - sur Mac, la touche « Fin » fait défiler la page au lieu d'aller au bout d'un champ : dans un test, `ArrowRight` après une arrivée par Tab ;
  - `admin.spec.ts` supprime des zones de livraison sans les recréer : ne pas supposer les zones du seed ;
  - une compilation dans un `NEXT_DIST_DIR` que git n'ignore pas modifie `tsconfig.json` et fait lire ses fichiers à Tailwind : compiler dans `.next-e2e` ou un dossier ignoré, et rendre `tsconfig.json` après usage ;
  - machine à 8 Go de mémoire, souvent en swap : un ajout au panier (action serveur qui redessine la mise en page) a été mesuré jusqu'à 9 s. La première attente qui suit un ajout au panier prend `{ timeout: CART_ADD_TIMEOUT }` (`e2e/helpers.ts`, 15 s) ; ne pas relever le délai global de Playwright ;
  - `personnalisation.spec.ts` consomme 14 envois par passage : avec `--repeat-each=5` ou plus, il bute sur la limite de 60 envois en 10 min, et l'échec ressemble à une lenteur. Pour répéter un test qui envoie des fichiers, lui donner son propre `x-forwarded-for` ;
  - capture `fullPage` : les éléments `sticky` et `fixed` (en-tête, objet de la personnalisation, barre latérale du back-office) apparaissent décalés. Ce n'est pas un défaut de la page.
- **Mesures de temps** : la machine du propriétaire fait tourner d'autres travaux (autre projet, Roblox Studio). Les temps de `mesure-telephone.mjs` ne valent qu'avec une charge (`uptime`) inférieure à 6, sinon en séries alternées avant / après. Les octets, eux, ne dépendent pas de la charge.
- **Pas de configuration Prettier** dans le dépôt : `npx prettier --write` recoupe tout à 80 colonnes. Ne pas le lancer sur les fichiers existants.
- **Recherche de photos** : l'interface non officielle d'Unsplash est bloquée dans cet environnement. Utiliser les photos de `public/products/` ou celles fournies par le propriétaire.

## Limites actuelles (voir phase 7)

Paiement Mobile Money confirmé à la main par le vendeur (pas d'API opérateur), aucun SMS envoyé par le site, limites de débit en mémoire et adresse du client forgeable sans proxy de confiance, mentions légales à compléter, malgache à faire relire.
