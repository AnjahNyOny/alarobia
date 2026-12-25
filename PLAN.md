# Plan de refonte : de « Sève » à Alarobia

> Suivi de l'avancement : [PROGRESS.md](PROGRESS.md). Règles permanentes du projet : [CLAUDE.md](CLAUDE.md).
> Chaque tâche se termine par une vérification réelle (tests, compilation, navigateur) avant d'être cochée.

**But.** Transformer la boutique généraliste existante en Alarobia : une boutique malgache d'objets du quotidien, à l'identité reconnaissable, en français, anglais et malgache, où le client personnalise son produit et le voit en 3D avant de commander.

**Approche.** On garde le socle qui fonctionne (catalogue, panier, commande, comptes, back-office : 19 étapes de test passent en production). On le fait évoluer par phases, chacune livrable et testable seule. L'ordre évite de toucher deux fois aux mêmes fichiers : d'abord l'outillage et la traduction, puis le design (les pages sont réécrites une seule fois, directement traduites), puis le commerce malgache, puis la 3D.

**Technologies.** Existant : Next.js 16, TypeScript, Tailwind v4, shadcn/ui, Prisma + SQLite, Zod. Ajouts : `next-intl` (traduction), `three` + `@react-three/fiber` + `@react-three/drei` (3D), Vitest (tests unitaires), `@playwright/test` et `@axe-core/playwright` (tests navigateur et accessibilité).

## Contraintes valables pour toutes les tâches

- Trois langues : `fr` (par défaut), `en`, `mg`. Aucun texte visible en dur dans un composant.
- Une clé de traduction absente en `en` ou `mg` retombe sur le français, jamais sur le nom de la clé.
- Devise par défaut : ariary, affiché « 25 000 Ar », sans décimales. Montants stockés en entiers.
- Le public cible navigue souvent sur un téléphone Android modeste et une connexion lente : la page d'accueil et le catalogue ne chargent jamais la 3D d'office, et tout reste utilisable sans WebGL.
- Largeur minimale supportée : 320 px. Les mots malgaches sont longs (« Alatsinainy », « fandoavam-bola ») : aucun libellé ne doit déborder ni être tronqué sans alternative.
- Accessibilité : navigation clavier complète, focus visible, `prefers-reduced-motion` respecté, contrastes AA.
- Règles de design et pièges connus : voir `CLAUDE.md`.
- Node 22, `npm`. Pas de dépendance ajoutée sans raison écrite dans `PROGRESS.md`.

## Points de vigilance à tester

Cas que les tâches ne couvrent pas d'elles-mêmes et qui ont le plus de chances de gêner un vrai utilisateur. Chacun doit avoir son test dans la tâche indiquée.

1. **Téléphone sans WebGL ou trop lent** : le client voit un aperçu 2D du produit personnalisé et peut commander (tâche 4.6).
2. **Image envoyée inadaptée** : photo de 12 Mo, HEIC d'iPhone, fichier renommé en `.jpg`, SVG : refus avec un message qui dit quoi faire (tâche 4.3).
3. **Texte de personnalisation inattendu** : émojis, apostrophes, 200 caractères, uniquement des espaces (tâche 4.2).
4. **Changement de langue en cours de commande** : le panier, le code promo et la saisie du formulaire sont conservés (tâche 1.5).
5. **Traduction manquante d'un produit** : la fiche s'affiche en français avec les libellés d'interface dans la langue choisie, sans champ vide (tâche 1.4).
6. **Gros montants en ariary** : « 1 250 000 Ar » tient dans les cartes produit, le panier et les tableaux du back-office à 320 px (tâche 3.1).
7. **Paiement Mobile Money déclaré mais jamais reçu** : la commande reste « en attente », le stock est rendu à l'annulation (tâche 3.3).

---

## Phase 0 — Outillage et point de départ

Poser les garde-fous avant de modifier quoi que ce soit.

### 0.1 Tests unitaires
- **Fichiers** : `vitest.config.ts`, `src/lib/__tests__/pricing.test.ts`, `format.test.ts`, `form.test.ts` ; script `npm test`.
- **Contenu** : couvrir la logique déjà écrite et jamais testée unitairement : `shippingCost` (seuil de gratuité, seuil à 0), `parseAmountToCents`, `slugify`, `safeNext` (refus des redirections externes), `discountPercent`.
- **Vérification** : `npm test` passe ; chaque test a été vu en échec une fois (en cassant volontairement la fonction).

### 0.2 Tests navigateur dans le dépôt
- **Fichiers** : `playwright.config.ts`, `e2e/achat.spec.ts`, `e2e/compte.spec.ts`, `e2e/admin.spec.ts`, `e2e/mobile.spec.ts` ; script `npm run test:e2e`.
- **Contenu** : porter le parcours de 19 étapes écrit hors dépôt pendant la première version. Le serveur de test démarre sur le port 3100 avec une base dédiée (`prisma/test.db`), réinitialisée avant chaque exécution.
- **Vérification** : `npm run test:e2e` passe deux fois de suite.

### 0.3 Node 22 et commit de référence
- Passer sur Node 22 (`.nvmrc` déjà présent), retirer l'`overrides` `magic-string`, vérifier build et tests.
- Committer l'état actuel comme point de retour (si le propriétaire l'autorise : décision D1).

**Livrable** : un dépôt où `npm test`, `npm run test:e2e`, `npm run lint` et `npm run build` passent.

---

## Phase 1 — Trois langues

L'infrastructure d'abord, pour que les pages redessinées en phase 2 soient écrites directement traduites.

### 1.1 Routage par langue
- **Fichiers** : `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/i18n/navigation.ts`, `src/middleware.ts`, déplacement de `src/app/(store)` et `src/app/admin` sous `src/app/[locale]/`.
- **Décisions** : préfixe toujours présent (`/fr`, `/en`, `/mg`) ; `/` redirige selon le cookie de langue puis l'en-tête du navigateur, sinon `fr`. Segments d'URL communs aux trois langues, en anglais (`/products`, `/cart`, `/checkout`, `/account`) : aucun mot malgache dans une URL tant qu'il n'a pas été relu. Les anciennes URL françaises redirigent.
- **Interfaces produites** : `Link`, `redirect`, `useRouter`, `usePathname` de `@/i18n/navigation` remplacent ceux de Next dans tout le projet.
- **Piège** : le middleware doit enchaîner la détection de langue puis le contrôle d'accès (`/admin`, `/account`) sur le chemin privé de son préfixe.
- **Tests** : unitaires sur la fonction qui retire le préfixe et décide de la protection ; navigateur : `/` redirige, `/mg/admin` sans session renvoie vers `/mg/login`.

### 1.2 Fichiers de messages
- **Fichiers** : `messages/fr.json`, `en.json`, `mg.json`, `src/i18n/__tests__/messages.test.ts`, `docs/glossaire.md`.
- **Structure** : un espace de noms par zone (`common`, `nav`, `home`, `catalog`, `product`, `cart`, `checkout`, `account`, `auth`, `help`, `errors`, `customizer`, `admin.*`).
- **Test** : les trois fichiers ont exactement les mêmes clés et les mêmes variables (`{count}`, `{price}`) ; le test échoue en nommant la clé fautive.
- **Glossaire** : les termes récurrents et leur traduction retenue (panier → *harona*, livraison → *fanaterana*, paiement → *fandoavam-bola*, compte → *kaonty*…), pour que le vocabulaire reste le même d'un écran à l'autre.
- **Malgache** : rédigé par Claude, donc **à relire par un locuteur natif** avant mise en ligne (décision D2). Les clés non relues sont listées dans `docs/glossaire.md`.

### 1.3 Formats selon la langue
- **Fichiers** : `src/lib/format.ts` et ses tests.
- **Interfaces** : `formatPrice(cents, currency, locale)`, `formatDate(date, locale, style)`, `weekdayName(date, locale)`.
- **Détail** : si le moteur ne connaît pas les noms de jours ou de mois malgaches, une table écrite à la main prend le relais (Alatsinainy, Talata, Alarobia, Alakamisy, Zoma, Sabotsy, Alahady). Le test vérifie le résultat réel dans les trois langues.

### 1.4 Contenu du catalogue traduit
- **Fichiers** : `prisma/schema.prisma` (`ProductTranslation`, `CategoryTranslation`, annonce de la boutique par langue), `src/lib/localize.ts` et ses tests, `src/lib/catalog.ts`.
- **Modèle** : les champs actuels du produit restent la version française de référence ; une ligne de traduction par langue supplémentaire (nom, accroche, description, caractéristiques).
- **Interface** : `localizeProduct(product, locale)` renvoie le produit avec chaque champ traduit s'il existe et non vide, sinon le français.
- **Recherche** : cherche dans la langue active et dans le français.

### 1.5 Sélecteur de langue et messages d'erreur
- **Fichiers** : `src/components/store/language-switcher.tsx`, `src/lib/schemas.ts`, toutes les actions de `src/actions/`.
- **Sélecteur** : dans l'en-tête et le pied de page, reste sur la même page, mémorise le choix. Noms affichés dans leur propre langue : Français, English, Malagasy.
- **Erreurs** : les schémas Zod deviennent des fabriques recevant la fonction de traduction ; les actions renvoient des messages traduits.
- **Test navigateur** : point de vigilance 4.

**Livrable** : le site actuel, inchangé visuellement, entièrement navigable dans les trois langues.

---

## Phase 2 — Identité Alarobia

Méthode du skill `frontend-design` : plan, relecture contre les clichés, construction, critique sur captures. Les pages sont réécrites ici, avec leurs textes dans `messages/`.

### 2.1 Jetons de design et typographie
- **Fichiers** : `src/app/globals.css`, `src/app/[locale]/layout.tsx`.
- **Palette** (à ajuster sur captures) : blanc `#FFFFFF` (fond), pierre `#F3F2EE` (fond des photos), indigo `#1F2547` (texte, boutons), latérite `#B4401F` (marque, promotions), raphia `#EBC45A` (surbrillance : nouveauté, jour sélectionné), ligne `#E3E1DA`.
- **Typographie** : une seule famille, Archivo, dont on exploite l'axe de largeur. Titres : étroite et grasse, comme une enseigne peinte de marché. Texte : largeur normale. Échelle typographique définie une fois, chiffres tabulaires pour les prix.
- **Vérification** : contrastes AA mesurés pour chaque paire texte/fond utilisée.

### 2.2 Logo
- **Fichiers** : `src/components/logo.tsx`, `src/app/icon.svg`, `src/app/apple-icon.png`, `public/og.png`.
- **Idée** : une étiquette de prix à œillet portant « Ar ». C'est l'abréviation de l'ariary et le début d'Alarobia. À côté, le nom en minuscules, Archivo étroite grasse.
- **Livrable** : SVG en trois versions (complet, pictogramme seul, monochrome), lisible à 16 px.

### 2.3 En-tête, pied de page, navigation
- Recherche mise en avant (on vient chercher un objet), rayons en liste, sélecteur de langue, panier.
- Pied de page indigo. Suppression des libellés en majuscules, des points médians et des flèches décoratives.

### 2.4 Accueil
- **Structure** :
  ```
  ┌───────────────────────────────────────────────────────────┐
  │ Titre large, étroit, gras, aligné à gauche                │
  │ Recherche                    [démo 3D en phase 4]         │
  ├───────────────────────────────────────────────────────────┤
  │ Alatsinainy  Talata  ALAROBIA  Alakamisy  Zoma  Sabotsy … │
  │   aujourd'hui ▢                livré ici ■                │
  ├───────────────────────────────────────────────────────────┤
  │ Rayons : liste typographique avec le nombre d'articles    │
  │ Nouveautés de la semaine : grille de produits             │
  │ Commander en trois temps : choisir, payer, recevoir       │
  └───────────────────────────────────────────────────────────┘
  ```
- **L'élément mémorable** : la frise de la semaine en malgache. Elle a une fonction : montrer quel jour arrive une commande passée maintenant. Elle rappelle le nom de la marque sans le commenter.
- **Retiré** : le bloc éditorial « notre parti pris », la grille de catégories en photos, le bandeau de garanties à quatre icônes.
- La numérotation « trois temps » est justifiée : c'est une vraie séquence.

### 2.5 Catalogue, carte produit, fiche produit
- Carte : photo carrée sur fond pierre, nom, prix en ariary bien visible, note. Pas d'effet de zoom au survol sur chaque carte.
- Fiche : estimation de livraison avec le jour en clair (« Commandé aujourd'hui, livré d'ici Talata 17 »).

### 2.6 Panier, commande, compte, pages d'aide
- Même système. La page « À propos » est réécrite autour du nom et du projet (texte à valider par le propriétaire, décision D3).

### 2.7 Critique sur captures
- Captures à 320, 390, 768 et 1440 px dans les trois langues. Chaque page est relue contre la liste des clichés de `CLAUDE.md`, puis un élément décoratif est retiré.

**Livrable** : une boutique qu'on ne confond pas avec un modèle, vérifiée sur captures.

---

## Phase 3 — Commerce malgache

### 3.1 Ariary et catalogue de démonstration
- **Fichiers** : `prisma/seed.mjs`, réglages par défaut du schéma.
- Devise par défaut MGA. Nouveau catalogue d'objets du quotidien (cuisine, maison, vannerie et textile, épicerie, soin, électronique), prix réalistes en ariary, traduit dans les trois langues, clients et adresses malgaches.
- Photos : celles déjà présentes dans `public/products/` ; le propriétaire peut fournir les siennes (décision D4).
- **Test** : point de vigilance 6.

### 3.2 Adresses et zones de livraison
- **Fichiers** : `prisma/schema.prisma` (`ShippingZone`), `src/lib/shipping.ts` et ses tests, formulaire de commande.
- Adresse adaptée : nom, téléphone (+261), adresse ou lot, quartier, ville, province (Antananarivo, Antsiranana, Fianarantsoa, Mahajanga, Toamasina, Toliara). Code postal facultatif.
- Zones modifiables dans le back-office : nom, tarif, délai minimal et maximal. Seuil de gratuité conservé.
- **Interface** : `estimateDelivery(date, zone)` renvoie la date de livraison prévue en sautant le dimanche. C'est elle qui alimente la frise de la semaine.

### 3.3 Paiement Mobile Money et à la livraison
- **Fichiers** : `src/actions/checkout.ts`, `src/actions/admin/orders.ts`, réglages (numéros marchands), pages de confirmation.
- **Fonctionnement, sans intégration technique** : le client choisit MVola, Orange Money ou Airtel Money. La confirmation affiche le numéro du marchand, le montant et la référence à indiquer. Le client saisit la référence de sa transaction. La commande reste « en attente » jusqu'à ce que le vendeur confirme la réception dans le back-office. C'est ainsi que travaillent beaucoup de petits vendeurs, et c'est utilisable en vrai dès maintenant.
- Paiement à la livraison conservé. Carte bancaire retirée (réactivable en phase 7).
- **Test** : point de vigilance 7.

### 3.4 Renommage
- Nom de boutique, adresses e-mail de démonstration, métadonnées, `README.md`.

**Livrable** : un parcours d'achat crédible pour un client à Madagascar, en ariary, payé par Mobile Money.

---

## Phase 4 — Personnalisation en direct et en 3D

Le client choisit une couleur, écrit un texte, ajoute une image, et voit le résultat tourner sous ses yeux.

### 4.1 Modèle de données
- **Fichiers** : `prisma/schema.prisma`, `src/lib/customization.ts` et ses tests.
- Produit : gabarit 3D (`mug`, `gourde`, `carnet`, `tote`, ou aucun), couleurs proposées, longueur maximale du texte, image autorisée ou non, supplément de prix.
- `Customization` : produit, couleur, texte, police, couleur du texte, image, position et taille, aperçu, fichier d'impression.
- Ligne de panier : `{ id, q, c }` où `c` est l'identifiant de personnalisation. Deux personnalisations différentes du même produit font deux lignes.
- Ligne de commande : copie figée de la personnalisation, de l'aperçu et du fichier d'impression.

### 4.2 Dessin de la surface imprimée
- **Fichiers** : `src/lib/customizer/layout.ts` (fonctions pures, testées), `src/components/customizer/texture.ts`.
- Une fonction pure calcule où et à quelle taille placer le texte et l'image dans la zone imprimable de chaque gabarit. Le même dessin sert à la texture 3D, à l'aperçu 2D et au fichier d'impression haute définition : ce que le client voit est ce que le vendeur reçoit.
- **Test** : point de vigilance 3.

### 4.3 Envoi d'image par le client
- **Fichiers** : `src/app/api/customizer/upload/route.ts`, `src/lib/upload.ts` et ses tests.
- Point d'envoi public, donc strict : type vérifié sur le contenu réel du fichier et non sur son nom, 5 Mo maximum, image réduite à 2048 px dans le navigateur avant l'envoi (économie de données mobiles), nom généré par le serveur, nombre d'envois limité par adresse IP, SVG refusé.
- Script de nettoyage des images jamais commandées après sept jours.
- **Test** : point de vigilance 2.

### 4.4 Gabarits 3D
- **Fichiers** : `src/components/customizer/models/{mug,gourde,carnet,tote}.tsx`, `scene.tsx`.
- Modèles construits par le code, sans fichier externe à télécharger : léger et sans question de licence. Éclairage local, ombre de contact, rotation au doigt et à la souris, boutons de rotation accessibles au clavier.
- Rotation automatique lente uniquement jusqu'à la première interaction, désactivée si l'utilisateur a demandé moins d'animations.

### 4.5 Interface de personnalisation
- **Fichiers** : `src/components/customizer/customizer.tsx`, intégration dans la fiche produit, `src/actions/customizer.ts`.
- Sur la fiche d'un produit personnalisable : onglets « Photos » et « Personnaliser ». Réglages en vrais champs de formulaire (pastilles de couleur nommées, champ texte avec compteur, choix de police, envoi d'image, curseurs de taille et de position).
- « Ajouter au panier » enregistre la personnalisation, l'aperçu et le fichier d'impression, puis ajoute la ligne. L'aperçu apparaît dans le panier, la commande et l'espace client.
- Mention claire : un article personnalisé n'est ni repris ni échangé.

### 4.6 Chargement et solution de repli
- La 3D n'est téléchargée qu'à l'ouverture de l'onglet. Sans WebGL, ou si l'appareil peine, l'aperçu 2D prend le relais avec les mêmes réglages.
- **Test** : point de vigilance 1 ; mesure du poids de la page d'accueil et du catalogue avant et après (ils ne doivent pas grossir).

### 4.7 Démonstration sur l'accueil
- Dans le héros : « Écrivez votre prénom » et une tasse qui l'affiche en direct. Chargée seulement quand le visiteur touche le champ ; avant cela, une image fixe.
- C'est l'audace de la page d'accueil. La frise de la semaine reste, discrète.

**Livrable** : commander une tasse à son nom, la voir en 3D, et retrouver l'aperçu jusque dans la commande.

---

## Phase 5 — Back-office

### 5.1 Produits : traductions et personnalisation
- Onglets de langue dans le formulaire produit, avec indicateur de traduction manquante. Bloc « Personnalisation » : gabarit, couleurs, options, supplément.

### 5.2 Commandes personnalisées et paiements
- Détail de commande : aperçu, texte, couleur, téléchargement du fichier d'impression et de l'image d'origine. Bouton « Paiement reçu » pour le Mobile Money, avec la référence saisie par le client.

### 5.3 Réglages
- Zones de livraison, numéros Mobile Money, annonce par langue.

### 5.4 Interface du back-office en trois langues et aux couleurs d'Alarobia
- Sobre : le back-office reste un outil de travail.

**Livrable** : le vendeur gère seul traductions, produits personnalisables, paiements et livraisons.

---

## Phase 6 — Qualité

- **6.1 Accessibilité** : contrôle automatique (axe) sur chaque page dans les tests navigateur, puis parcours au clavier seul.
- **6.2 Performance** : mesure sur un profil « téléphone modeste, 3G lente » ; budget de poids par page noté dans `PROGRESS.md`.
- **6.3 Sécurité** : revue avec `/security-review` ; limitation de débit sur la connexion, l'inscription et l'envoi d'images.
- **6.4 Référencement** : balises `hreflang`, plan du site par langue, données structurées, image de partage.
- **6.5 Parcours complets** dans les trois langues, sur mobile et ordinateur, en production locale.
- **6.6 Documentation** : `README.md` et `CLAUDE.md` à jour.

---

## Phase 7 — Mise en ligne, puis ce qu'une vraie boutique demande

Décidé par le propriétaire le 18/11/2026 : **aucune option payante**.
- Hébergement sur l'offre gratuite de **Netlify**, mise à jour à chaque envoi sur `main`. Écartés :
  - Vercel, dont l'offre gratuite interdit l'usage commercial et dont l'offre Pro est payante ;
  - Cloudflare : code du serveur limité à 3 Mo, et changement de pilote pour Prisma.
- Base PostgreSQL sur l'offre gratuite de **Neon** ; fichiers envoyés dans **Netlify Blobs**, sans compte de plus.
- Adresse en `.netlify.app` d'abord. Un domaine se branchera plus tard en changeant `NEXT_PUBLIC_SITE_URL`.
- L'ancien projet Vercel (`anjahnyonys-projects/alarobia`) est à débrancher de GitHub, sinon chaque envoi le remettrait en ligne.

La phase est découpée en sous-phases indépendantes. **7A met la boutique en ligne** et se détaille ci-dessous. 7B à 7D se détaillent quand le propriétaire les demande.

### Contraintes propres à la phase 7A

- **Quotas gratuits** : Netlify compte en crédits (300 par mois sur l'offre gratuite). Au-delà, le site se met en pause jusqu'au mois suivant, sans jamais facturer. Chaque mise en ligne en consomme : on n'envoie sur GitHub que des lots finis et vérifiés.
- **Région** : la base Neon est créée dans la région des fonctions Netlify du site, pour que chaque requête n'ait pas à traverser un océan. Par défaut, fonctions et Netlify Blobs sont tous deux en `us-east-2` (Ohio) : Neon en `aws-us-east-2`. Si le propriétaire change la région des fonctions, passer la même `region` à `getStore` avant le premier envoi en ligne (les données écrites ne changent pas de région).
- **En local et dans les tests** : PostgreSQL 17 (Homebrew), installé le 18/11/2026.
  - Bases `alarobia` (développement) et `alarobia_test` (tests), créées en collation `C.UTF-8` (fournisseur `builtin`).
  - Utilisateur `mac`, sans mot de passe : `postgresql://mac@localhost:5432/<base>`.
- **Fichiers envoyés** : ils restent sur le disque en local et dans les tests (`uploads/`, `uploads-test/`). Netlify Blobs ne sert que quand le code tourne sur Netlify.
- **Fuseau** : les tests unitaires et navigateur tournent avec `TZ=UTC`, comme les fonctions Netlify.
- **Taille des envois** : les fonctions Netlify refusent les requêtes de plus de 6 Mo. Avec l'encodage d'un formulaire, aucun envoi ne doit dépasser 4 Mo.
- **Schéma** :
  - `prisma db push` en local et dans les tests ;
  - en production, migrations versionnées (`prisma/migrations/`), appliquées par `prisma migrate deploy` à la compilation.
- **Dépendances** : une seule ajoutée, `@netlify/blobs` (stockage des envois sur Netlify).
- **GitHub** : rien n'y part sans la demande du propriétaire, puisqu'un envoi met le site en ligne.

### Points de vigilance de la phase 7A

Ils complètent les sept points du début du plan. Chacun a son test dans la tâche indiquée.

8. **Recherche et majuscules** : « CAFÉ », « Café » et « café » trouvent les mêmes produits, dans la boutique et dans le back-office. PostgreSQL, contrairement à SQLite, compare `contains` à la lettre près, majuscules comprises (7.1).
9. **Commandes simultanées sur le dernier stock** : vingt commandes arrivent en même temps sur un article qui n'a plus que cinq exemplaires. Cinq passent, quinze sont refusées pour rupture, et le stock finit à 0 sans jamais devenir négatif (7.1).
10. **Commande tard le soir** : une commande passée à 23 h 30 à Antananarivo (20 h 30 UTC) s'affiche à 23:30 et compte pour ce jour-là dans le tableau de bord, même sur un serveur en UTC (7.3).
11. **Photo de téléphone de 8 Mo**, envoyée par le vendeur ou par un client : elle est réduite dans le navigateur, ou refusée avec un message qui dit quoi faire. Jamais une erreur muette de l'hébergeur (7.2).
12. **Réglage de production manquant** (Netlify Blobs injoignable, `AUTH_SECRET`, `CRON_SECRET`) : l'échec est explicite et nomme ce qui manque. Jamais d'écriture sur le disque éphémère des fonctions, qui perdrait le fichier en silence (7.2, 7.4).

### 7.0 Prénom de démonstration « Anjah »
- Le propriétaire a changé le prénom dans le code et les tests.
- Photo fixe refaite au même cadrage (`public/home/tasse-anjah.jpg`) ; `DEMO_STILL` et `README.md` à jour.

### 7.1 PostgreSQL
- **Fichiers** :
  - modifiés : `prisma/schema.prisma`, `.env.example`, `playwright.config.ts`, `src/lib/__tests__/promo-consume.test.ts` ;
  - les quatre recherches : `src/app/[locale]/(store)/products/page.tsx`, `src/app/[locale]/admin/{products,orders,customers}/page.tsx` ;
  - créés : `prisma/migrations/0_init/migration.sql`, `prisma/migrations/migration_lock.toml`, `src/lib/__tests__/migrations.test.ts`, `src/lib/__tests__/stock.test.ts`.
- **Connexion** : `datasource db { provider = "postgresql", url = env("DATABASE_URL"), directUrl = env("DATABASE_URL_UNPOOLED") }`.
  - L'adresse regroupée de Neon (pooler) sert à l'application, l'adresse directe aux migrations. Le propriétaire les copie depuis Neon dans les variables du site Netlify.
  - En local, les deux valent `postgresql://mac@localhost:5432/alarobia`.
- **Nettoyage du schéma** (la base de production part vide) :
  - retirer les colonnes obsolètes `StoreSettings.shippingStandardCents` et `shippingExpressCents` ;
  - retirer le `@map("shippingMethod")` de `Order.shippingZone`.
- **Migration initiale** : générée sans base, par `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`.
  - Test `migrations.test.ts` : `prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --exit-code`, avec une base fantôme dans un schéma temporaire de `alarobia_test`. Sortie 0 attendue. Un changement de schéma sans migration fait échouer `npm test`.
- **Recherche** : `mode: "insensitive"` sur chaque `contains` des quatre recherches, traductions comprises. Test du point 8 dans `e2e/langues.spec.ts` ou `e2e/admin.spec.ts`.
- **Tests sur PostgreSQL** :
  - les tests unitaires qui ont besoin d'une base créent un schéma temporaire (`?schema=<nom>_<aléatoire>`) dans `TEST_DATABASE_URL`, qui vaut par défaut `postgresql://mac@localhost:5432/alarobia_test`, et le suppriment à la fin ;
  - les tests navigateur utilisent `alarobia_test`, schéma `public`.
- **Stock** : le décrément conditionnel de `src/actions/checkout.ts` passe dans `reserveStock(tx: Prisma.TransactionClient, lines: { productId: string; quantity: number }[]): Promise<boolean>` (`src/lib/stock.ts`), si ce n'est pas déjà une fonction. `stock.test.ts` couvre le point 9 contre une vraie base.
- `prisma/seed.mjs` doit produire les mêmes données qu'avant (`demo-catalog.test.ts` reste vert).
- **Fini quand** : `npm test` et toute la suite `npm run test:e2e` passent contre PostgreSQL en local ; `lint`, `tsc` et la compilation sont propres.

### 7.2 Fichiers envoyés dans Netlify Blobs
- **Fichiers** :
  - créés : `src/lib/storage.ts` et ses tests, `src/lib/cleanup.ts` et ses tests, `src/app/api/cron/nettoyage/route.ts`, `.github/workflows/nettoyage.yml` ;
  - modifiés : les deux points d'envoi (`api/customizer/upload`, `api/admin/upload`), `src/app/uploads/[name]/route.ts`, la route de téléchargement du back-office (`api/admin/orders/…/[file]`), `src/actions/customizer.ts`, `src/components/admin/image-uploader.tsx`, `src/lib/upload.ts`, les messages (fr, en, mg), le commentaire de `Customization` dans `prisma/schema.prisma` (il cite le script supprimé) ;
  - supprimé : `scripts/nettoyer-personnalisations.mjs`.
- **Interface** (`src/lib/storage.ts`, `server-only`) : plus aucun autre fichier ne touche au disque des envois.
  - `saveUpload(name: string, bytes: Uint8Array, contentType: string): Promise<void>`
  - `readUpload(name: string): Promise<{ bytes: Uint8Array; contentType: string } | null>`
  - `uploadExists(name: string): Promise<boolean>`
  - `listUploads(prefix: string): Promise<{ name: string; uploadedAt: Date }[]>`
  - `deleteUploads(names: string[]): Promise<void>`
- **Choix du stockage** :
  - Netlify Blobs quand le code tourne sur Netlify : magasin `uploads` en cohérence forte (`getStore({ name: "uploads", consistency: "strong" })`), chaque fichier avec ses métadonnées `{ contentType, uploadedAt }`. Le signe « on tourne sur Netlify » est celui que donne la documentation de `@netlify/blobs` (à relever et à citer dans le code).
  - Sinon le disque, comme aujourd'hui (`upload-dir.ts`).
  - Sur Netlify, si le magasin est injoignable : erreur explicite (point 12), jamais de repli sur le disque.
- **Adresses des fichiers** : celles qui sont en base ne changent pas (`/uploads/<nom>`).
  - La route `/uploads/[name]` lit par `readUpload`, garde ses en-têtes et ajoute `Netlify-CDN-Cache-Control: public, max-age=31536000, immutable`, pour que le réseau de Netlify serve les demandes suivantes sans relancer la fonction.
  - Le fichier d'impression peut-il dépasser 4 Mo (sac, image en grand) ? À mesurer. Si oui, vérifier que le téléchargement passe sous la limite de réponse des fonctions Netlify, sinon le dire avant de choisir.
- **Taille des envois** (point 11) :
  - `MAX_UPLOAD_BYTES` passe de 5 à 4 Mo, avec les textes « 4 Mo », « 4 MB » dans les trois langues ;
  - les photos envoyées par le vendeur sont réduites dans le navigateur à 2048 px, comme l'image du client (même fonction que `send-image.ts`).
  - Tests : une photo de 8 Mo envoyée depuis le back-office et depuis la fiche arrive réduite, sous 4 Mo.
- **Nettoyage** :
  - `staleFiles` passe du script à `src/lib/cleanup.ts`, avec ses tests, à côté de `cleanupCustomizations({ dryRun, now }): Promise<{ abandoned: number; files: string[] }>` ;
  - route `GET /api/cron/nettoyage` : `Authorization: Bearer <CRON_SECRET>`, 401 sinon, 503 si `CRON_SECRET` n'est pas défini, `?dry-run=1` pour un essai à blanc ;
  - déclenchée chaque jour par GitHub Actions (`.github/workflows/nettoyage.yml`, `schedule: "0 1 * * *"`, soit 4 h à Antananarivo, plus `workflow_dispatch` pour un lancement à la main). Le flux de travail appelle la route avec `curl --fail`, en lisant les secrets du dépôt `SITE_URL` et `CRON_SECRET`. C'est gratuit, et cela ne dépend pas de l'hébergeur.
- **Tests** :
  - le disque dans un dossier temporaire (les cinq fonctions) ;
  - Netlify Blobs avec `vi.mock("@netlify/blobs")` : nom et options du magasin, métadonnées écrites, lecture, liste, suppression ;
  - magasin injoignable sur Netlify ;
  - la route de nettoyage : sans secret, avec un mauvais secret, sans variable, à blanc ;
  - les tests navigateur existants restent sur le disque et passent tels quels.
- **Fini quand** : tests unitaires et suite navigateur verts, et `grep -rn "node:fs" src` ne trouve plus que `storage.ts`, `upload-dir.ts` et ce qui ne concerne pas les envois (image de partage, tests).

### 7.3 Heures du back-office à l'heure de Madagascar
- **Fichiers** : `src/lib/format.ts` et ses tests, `src/app/[locale]/admin/page.tsx`, `vitest.config.mts` (`test.env.TZ = "UTC"`), `playwright.config.ts` (`TZ: "UTC"` dans l'environnement du serveur).
- **Affichage** : toute date ou heure affichée passe `timeZone: "Indian/Antananarivo"` à `Intl`, ou part de `madagascarTime()` pour le malgache écrit à la main.
- **Tableau de bord** : les clés de jour et la fenêtre de 7 ou 30 jours partent de `madagascarTime()`, avec `madagascarDayKey(date: Date): string` (`src/lib/format.ts`).
- **Tests** (point 10), vus rouges avec `TZ=UTC` avant le correctif :
  - `2026-11-17T20:30:00Z` s'affiche le 17 novembre à 23:30, en fr, en et mg ;
  - `2026-11-17T21:30:00Z` s'affiche le 18 novembre à 00:30 ;
  - ces deux instants tombent dans deux jours différents du tableau de bord.
  - Les dates de livraison promises restent justes (tests de `shipping` verts sous `TZ=UTC`).

### 7.4 Réglages de production
- **`netlify.toml`** : commande de compilation `npx prisma migrate deploy && npm run build`. Node 22 vient de `.nvmrc`. Le reste est laissé à l'adaptateur Next.js de Netlify, sans réglage de plus (pas d'entrée `[[plugins]]` : l'adaptateur s'applique et se met à jour seul).
- **Moteur de Prisma** (relevé le 19/11/2026) : la compilation tourne sur l'image Ubuntu de Netlify, les fonctions sur Amazon Linux. Sans `binaryTargets = ["native", "rhel-openssl-3.0.x"]` dans le `generator client` de `prisma/schema.prisma`, la compilation réussit mais toute page qui lit la base échoue en ligne (« Query engine library for current platform "rhel-openssl-3.0.x" could not be found »). Sources : guide Prisma « Deploy to Netlify » (https://www.prisma.io/docs/orm/v6/prisma-client/deployment/serverless/deploy-to-netlify), fil https://answers.netlify.com/t/new-builds-are-breaking-in-runtime-with-prisma-errors/107755. Le générateur n'entre pas dans les migrations (`migrations.test.ts` reste vert). Vérifier que le fichier `libquery_engine-rhel-openssl-3.0.x.so.node` arrive bien dans la fonction : après `npm run build`, il doit figurer dans les traces de fichiers de Next (`.nft.json` des pages et routes qui lisent la base), que l'adaptateur Netlify embarque ; sinon `outputFileTracingIncludes` dans `next.config.ts`. Pas de `netlify-cli` (téléchargement lourd, compte probablement requis). Contrôle définitif en ligne en 7.5. Relevé le 19/11 : `x-nf-client-connection-ip` fait partie des en-têtes que Netlify garde explicitement vers les fonctions (https://answers.netlify.com/t/upcoming-change-stripping-exposed-netlify-headers-from-function-and-proxy-requests/52665).
- **Audit des dépendances** (relevé le 19/11/2026) : les 13 alertes de `npm audit` (10 modérées, 3 élevées) existaient avant `@netlify/blobs`, qui n'en ajoute aucune. Toutes viennent d'outils de développement ou de compilation (CLI Prisma par `deepmerge-ts`, CLI shadcn et ESLint par `minimatch`), aucune du code servi en ligne. Les correctifs proposés passent par des versions majeures (Prisma 7, shadcn 1) : ne pas les appliquer dans la 7A ; `npm audit fix` sans `--force` pour les seules alertes d'ESLint, si les tests restent verts.
- **Adresse du site** : `siteBase()` (`src/lib/seo.ts`) se rabat sur `process.env.URL`, l'adresse principale que Netlify fournit, quand `NEXT_PUBLIC_SITE_URL` est vide. Vérifier d'abord que `siteBase` ne sert que côté serveur, sinon le signaler. Test unitaire.
- **Adresse du client** : sur Netlify, `clientIp()` (`src/lib/rate-limit.ts`) lit d'abord `x-nf-client-connection-ip`, posé par Netlify (vérifier dans sa documentation que le client ne peut pas l'imposer), puis `x-forwarded-for` comme aujourd'hui. Tests unitaires. Premier relevé (19/11/2026) : le personnel de Netlify, sur son forum, ne garantit que cet en-tête pour l'adresse du client (https://answers.netlify.com/t/is-the-client-ip-header-going-to-be-supported-long-term/11203) ; aucune page de la documentation officielle trouvée qui dise qu'il est écrasé quand le client l'envoie. À confirmer en ligne en 7.5 : envoyer `x-nf-client-connection-ip: 1.2.3.4` et vérifier que la limite de débit compte bien la vraie adresse.
- **En-têtes de sécurité** sur toutes les adresses (`headers()` de `next.config.ts`), testés dans `e2e/securite.spec.ts` :
  - `X-Content-Type-Options: nosniff` ;
  - `Referrer-Policy: strict-origin-when-cross-origin` ;
  - `X-Frame-Options: DENY` ;
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`.
- **Données de départ en production** : `prisma/init-production.mjs`, lancé une fois à la main par `node --env-file=.env.secrets.local prisma/init-production.mjs`.
  - Il demande `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères au moins), et refuse de tourner (sortie 1 avec un message) si la base contient déjà un utilisateur, un produit ou une commande.
  - Il crée les réglages (numéros Mobile Money vides : seul le paiement à la livraison est proposé tant que le vendeur n'a pas saisi les siens ; adresse de contact = `ADMIN_EMAIL`), les zones de livraison, les rayons et les 27 produits avec leurs traductions et leurs photos, et le compte administrateur.
  - Décision du propriétaire (19/11/2026) : les produits sont créés **en brouillon**, sauf la tasse personnalisable `tasse-en-gres-vato`, en ligne pour le contrôle de la 7.5. Le propriétaire publie ensuite ceux qu'il garde, prix et stock corrigés. Sans produit à ce slug, le script échoue.
  - Il ne crée rien d'autre : ni client, ni avis (jamais de faux avis sur une vraie boutique), ni commande, ni code promo, ni abonné.
  - Il lit les mêmes données que `seed.mjs`, sans les recopier. La sortie de `seed.mjs` ne change pas.
  - Test unitaire sur un schéma temporaire : 1 utilisateur ADMIN, 27 produits dont 1 en ligne (la tasse), 0 avis, 0 commande, 0 code promo ; une seconde exécution est refusée, de même qu'une exécution sans `ADMIN_PASSWORD`.
- **Documentation** : `.env.example` documente chaque variable avec sa provenance (Neon, Netlify, à générer), et `README.md` gagne une section « Mise en ligne ». `AUTH_SECRET` absent ou trop court arrête déjà le serveur (`src/lib/auth.ts`).

### 7.4b Boutique de départ : textes justes quand le catalogue est presque vide
Ajoutée le 19/11/2026, après les captures d'une base remplie par `init-production.mjs` (une seule fiche en ligne, aucun numéro Mobile Money). Charger le skill `frontend-design` : ce sont des états d'interface.
- **Moyens de paiement annoncés** : l'accueil (« Commander en trois temps », étape « Payez ») promet « Par Mobile Money ou à la livraison » même quand aucun numéro Mobile Money n'est saisi, alors que la commande ne propose alors que la livraison. Le texte suit les moyens réellement ouverts (même règle que la commande et la fiche). Relever et traiter de même tout autre texte de la boutique qui promet le Mobile Money (aide, questions fréquentes) ; les CGV peuvent décrire tous les moyens possibles.
- **Rayon vide** : sans recherche ni filtre, « Aucun article ne correspond. Essayez un autre mot ou retirez un filtre » est faux. Message propre au rayon qui n'a encore aucun article, avec le lien vers tous les produits ; le message actuel reste quand une recherche ou un filtre est actif.
- **Tableau de bord sans commande** : « Dernières commandes » n'affiche que des en-têtes de colonnes, et l'axe du graphique répète « 0 » quatre fois. Un message quand il n'y a encore aucune commande ; un axe lisible à zéro.
- Textes en fr, en, mg. Tests : les deux cas de chaque état (avec et sans Mobile Money, rayon vide avec et sans filtre, tableau de bord avec et sans commande).
- Hors tâche, temporaire tant que les produits sont en brouillon : rayons à « 0 article » sur l'accueil et dans la navigation, même carte dans « Nouveautés » et « Les plus demandés ». Ils disparaissent quand le vendeur publie ses produits.

### 7.5 Mise en ligne (propriétaire et architecte)
Ordre revu le 19/11/2026 : Netlify compile dès qu'un site est créé depuis un dépôt. Créé avant l'envoi, il compilerait le code de la phase 4 (SQLite, sans `netlify.toml`) : échec ou site cassé, et des crédits perdus. Le code part donc d'abord, et le site est créé ensuite, ses variables saisies dès le formulaire d'import.

0. **Architecte, avant l'envoi** : route de diagnostic `GET /api/cron/adresse`, protégée comme le nettoyage (`Authorization: Bearer <CRON_SECRET>`, 503 sans la variable, 401 avec un mauvais secret, `no-store`). Elle renvoie à l'appelant ce que le serveur a reçu pour sa propre requête : `clientIp()`, `x-nf-client-connection-ip`, `x-forwarded-for`, `x-real-ip`. Contrôle de secret partagé avec la route du nettoyage, tests unitaires. Elle sert à l'étape 7 ; retirée en 7.6 une fois le contrôle fait.
1. **Propriétaire, avant l'envoi** :
   - débrancher l'ancien projet Vercel de GitHub, ou le supprimer ;
   - créer la base sur neon.tech (offre gratuite), **région AWS US East 2 (Ohio)**, celle des fonctions Netlify par défaut, et noter ses deux adresses, regroupée (*pooled*) et directe ;
   - générer `AUTH_SECRET` et `CRON_SECRET` (`openssl rand -base64 32` chacun) ;
   - choisir le nom du site Netlify (par exemple `alarobia`, soit `https://alarobia.netlify.app` s'il est libre).
2. **Architecte, quand le propriétaire le demande** : `git push` de `main`. Aucun hébergeur ne compile encore (Vercel débranché, site Netlify pas encore créé). Le flux de nettoyage devient actif sur GitHub : il échouerait à sa première heure (01:00 UTC) tant que ses secrets manquent, d'où l'étape 4 le jour même.
3. **Propriétaire, sur netlify.com** (offre gratuite) :
   - importer le dépôt GitHub `AnjahNyOny/alarobia` ; dans le formulaire d'import, donner le nom du site et ajouter, **avant de lancer le premier déploiement**, `DATABASE_URL` (adresse regroupée, hôte en `-pooler`, suivie de `&pgbouncer=true&connect_timeout=15` : Prisma 6 l'exige derrière PgBouncer, et la base gratuite met quelques secondes à se réveiller ; https://neon.com/docs/guides/prisma), `DATABASE_URL_UNPOOLED` (adresse directe, suivie de `&connect_timeout=15`), `AUTH_SECRET`, `CRON_SECRET` et `NEXT_PUBLIC_SITE_URL` (`https://<nom>.netlify.app`) ; la commande de compilation vient de `netlify.toml` ;
   - lancer le déploiement : Netlify applique les migrations à Neon puis compile ;
   - relever la région des fonctions du site ; si ce n'est pas `us-east-2`, le dire avant d'aller plus loin (la base Neon serait à recréer au bon endroit) ;
   - dans les variables du site, limiter ces cinq variables au contexte « Production ».
4. **Propriétaire, sur GitHub** : secrets du dépôt `SITE_URL` (`https://<nom>.netlify.app`) et `CRON_SECRET`, pour le nettoyage quotidien.
5. **Propriétaire, en local** : `.env.secrets.local` (ignoré par git) avec `DATABASE_URL` et `DATABASE_URL_UNPOOLED` égales à l'adresse **directe** de Neon, `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères au moins).
6. **Architecte** :
   - `node --env-file=.env.secrets.local prisma/init-production.mjs`, juste après le premier déploiement réussi (en attendant, la base est vide) ;
   - vérifier que la collation de la base Neon (`SHOW lc_collate`) est la même qu'en local, sinon le signaler.
7. **Contrôle en ligne (`verificateur`)** : `e2e/production.spec.ts`, lancé seulement si `PROD_URL` est défini.
   - Pages en fr, en et mg (accueil, catalogue, fiche, aide) : réponse 200, aucune erreur de console.
   - Envoi d'une image sur la fiche personnalisable, puis relecture de l'image par `/uploads/…` (le nettoyage l'effacera au bout de sept jours).
   - Connexion au back-office avec le compte du propriétaire.
   - En-têtes de sécurité, `hreflang` et adresse canonique sur l'adresse en ligne.
   - Poids des pages par `poids-pages.mjs` contre l'adresse en ligne, comparé aux budgets.
   - **Adresse du client** : `GET /api/cron/adresse` appelée avec un faux `x-nf-client-connection-ip: 203.0.113.7` et un faux `x-forwarded-for`. Si `clientIp` rend la fausse adresse, Netlify ne l'écrase pas : le signaler (les limites par adresse se contourneraient) avant de décider de la suite.
   - **Fonctions** : pages qui lisent la base sans erreur de moteur Prisma ; taille des fonctions relevée dans le journal de déploiement (deux moteurs embarqués, environ 35 Mo).
8. **Propriétaire** : une commande réelle de bout en bout (paiement à la livraison), puis son annulation dans le back-office.
9. **Nettoyage** : lancer une fois le flux de travail à la main depuis GitHub (onglet Actions), d'abord en essai à blanc, puis vérifier qu'il réussit.

**Livrable 7A** : la boutique tourne gratuitement sur son adresse `.netlify.app`, et les commandes, les comptes et les images survivent d'un déploiement à l'autre.

### 7.6 Aperçus sur une branche, sans crédits (proposé par le propriétaire le 19/11/2026)
Une mise en ligne de production coûte 15 crédits ; un déploiement de branche ou un aperçu, 0 crédit par déploiement (seules les visites comptent). Sources : https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/ et https://docs.netlify.com/environment-variables/overview/. On travaille donc sur une branche `preview`, vérifiée en ligne gratuitement, et `main` ne reçoit que les lots validés.
- **Base à part, avant tout envoi de `preview`** : branche Neon `preview` (offre gratuite : 10 branches par projet), créée depuis la base de production. Ses deux adresses vont sur Netlify comme valeurs du contexte « Branch deploys » (et « Deploy Previews ») de `DATABASE_URL` et `DATABASE_URL_UNPOOLED` ; les valeurs actuelles ne restent que pour « Production ». Sinon la compilation d'un aperçu appliquerait ses migrations à la base de production, et l'aperçu y écrirait comptes et commandes.
- **Secrets** : un `AUTH_SECRET` distinct pour les contextes autres que la production ; `CRON_SECRET` aussi.
- **Images** : le magasin Netlify Blobs du site est commun à tous les déploiements. Hors production, écrire dans un magasin à part (`uploads-preview`), d'après le contexte de déploiement ; vérifier comment le connaître dans une fonction (`CONTEXT` à l'exécution, ou valeur figée à la compilation).
- **Pas d'indexation** des adresses d'aperçu (`X-Robots-Tag: noindex` hors production ; vérifier d'abord si Netlify le pose déjà).
- **Netlify** : déploiements de branche limités à `preview` (configuration du site, branches et contextes de déploiement). Adresse : `https://preview--alarobia-shop.netlify.app`.
- **Façon de travailler** : vérifications locales, envoi sur `preview` (0 crédit), contrôle en ligne (`PROD_URL=https://preview--alarobia-shop.netlify.app npm run test:prod`), puis fusion dans `main` (15 crédits) quand le lot est validé. `CLAUDE.md` à mettre à jour selon ce que le propriétaire autorise pour les envois sur `preview`.

### Ce que la phase 7A ne fait pas (décidé)
- **Limites de débit partagées** : elles restent en mémoire, donc comptées par instance de fonction, ce qui les rend plus lâches. À revoir avec un stockage partagé si des abus apparaissent.
- **Politique CSP** : elle demande des nonces, incompatibles avec la mise en cache statique des pages. Plus tard.
- **Domaine personnalisé** : plus tard. Il suffira de l'ajouter dans Netlify et de changer `NEXT_PUBLIC_SITE_URL`.
- **Aperçus de déploiement** (branches, demandes de fusion) : aucun, on n'envoie que `main`. Les variables de la base ne sont définies que pour la production, donc un aperçu échouerait à la compilation au lieu de toucher la base réelle.
- **Surveillance des quotas** : le propriétaire consulte la consommation de crédits dans Netlify. Rien d'automatique.

### 7B E-mails (détaillée le 25/11/2026)

**But** : tenir les promesses du site par e-mail (« nous vous préviendrons dès l'expédition », lettre d'information), sans service payant. Ordre : 7.11 → 7.15, un commit par tâche, chacune vérifiée en local, puis le lot entier sur `preview`, essai réel, fusion dans `main` (une mise en ligne).

**Décidé** (propriétaire et architecte, 24 et 25/11/2026) :
- **Envoi par le compte Gmail de la boutique** `alarobia.shop@gmail.com`, SMTP `smtp.gmail.com:465` (TLS), mot de passe d'application. Variables `SMTP_USER` et `SMTP_PASSWORD`, saisies par le propriétaire sur Netlify (production et déploiements de branche), **jamais dans `.env*`** : en local et dans les tests, aucun e-mail ne part. Écartés : Brevo (réécrit un expéditeur Gmail, DMARC), Resend (domaine vérifié) ; à revoir avec un nom de domaine.
- **Bibliothèque** : `nodemailer` (licence MIT-0), version exacte relevée par `npm view nodemailer version` et figée dans `package.json`, avec `@types/nodemailer` si la version n'a pas ses types.
- **Limites de Gmail** (compte personnel, chiffres non officiels : environ 500 messages par jour, 100 destinataires par message ; un dépassement bloque l'envoi jusqu'à 24 h, https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace) : **un message par destinataire**, jamais de copie cachée groupée ; la lettre d'information plafonnée à **300 envois par 24 h glissantes** pour garder de la marge aux e-mails de commande.
- **Un e-mail ne fait jamais échouer une action** : envoi après la réponse par `after()` de `next/server` (pris en charge par Netlify, https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), erreur journalisée (`console.error`, sans l'adresse en clair), jamais relancée. Délai d'une fonction Netlify : 60 s d'après la documentation, 26 s d'après le forum ; on reste très en dessous.
- **Langue** : celle du client au moment de la commande (nouvelle colonne `Order.locale`) ; celle de l'inscription pour la lettre (`NewsletterSubscriber.locale`).
- **Expéditeur** « Alarobia <alarobia.shop@gmail.com> », `Reply-To` = `contactEmail` des réglages s'il n'est pas l'adresse d'exemple. Les avis au vendeur vont à `SMTP_USER`. Le propriétaire met `contactEmail` à `alarobia.shop@gmail.com` dans les réglages.
- **SMS** : pas de passerelle (aucun téléphone Android disponible, aucun service gratuit pour Madagascar). Remplacement : liens WhatsApp et SMS au texte prérempli dans le back-office (tâche 7.15).

**Points de vigilance** (chacun a son test dans la tâche qui le porte) :
1. Texte saisi par un client ou le vendeur (nom, adresse, note, texte de la lettre) qui contient du HTML : échappé dans la version HTML, intact dans la version texte.
2. Gmail refuse ou ne répond pas (identifiants faux, quota atteint, réseau) : la commande est créée, l'utilisateur ne voit rien d'anormal, l'erreur est journalisée ; l'envoi de la lettre s'arrête proprement et reprend où il en était.
3. Variables absentes en ligne : rien ne plante, une ligne d'erreur claire dans le journal de la fonction.
4. Inscription répétée de la même adresse, ou d'une adresse qui n'est pas la sienne : un seul e-mail de confirmation par 24 h et par adresse, et aucune lettre sans confirmation.
5. Lien de désinscription ouvert par un antivirus de messagerie (requête GET automatique) : ne désinscrit pas ; seul le bouton (POST) ou l'en-tête `List-Unsubscribe-Post` le fait.

#### 7.11 Socle d'envoi
- **Créer** `src/lib/mail/transport.ts` : `sendMail(message: MailMessage): Promise<boolean>` avec `MailMessage = { to: string; subject: string; html: string; text: string; replyTo?: string; headers?: Record<string, string> }`. Trois sorties : SMTP Gmail si `SMTP_USER` et `SMTP_PASSWORD` sont définis ; sinon, si `MAIL_OUTBOX` est défini (tests), un fichier JSON par message dans ce dossier ; sinon une ligne `console.info` (sujet et destinataire masqué). Renvoie `false` sur erreur, ne lève jamais. Un seul transporteur réutilisé.
- **Créer** `src/lib/mail/layout.ts` : `escapeHtml(s: string): string` et `renderMail(locale, { title, paragraphs, button?: { label, url }, footer? }): { html: string; text: string }` : HTML simple à styles en ligne (largeur 560 px, nom « Alarobia » en texte, couleur de la marque de `globals.css`), version texte équivalente. Aucune image distante.
- **Schéma** : `Order.locale String @default("fr")` ; migration `1_email` (voir CLAUDE.md, schéma Prisma) ; `placeOrder` enregistre `getLocale()`.
- `.gitignore` : dossier `.mail-outbox*`. `playwright.config.ts` : `MAIL_OUTBOX=.mail-outbox-e2e` pour le serveur de test, vidé au démarrage. `.env.example` et README : les deux variables, où les saisir, et pourquoi pas dans `.env`.
- **Tests** (`src/lib/__tests__/mail.test.ts`) : `escapeHtml` sur `<script>`, `&`, guillemets ; `renderMail` échappe titre et paragraphes et garde le texte brut intact ; `sendMail` écrit dans `MAIL_OUTBOX` sans SMTP ; `sendMail` renvoie `false` sans lever quand le transporteur échoue (transporteur simulé) ; `migrations.test.ts` reste vert.

#### 7.12 E-mails de commande
- **Créer** `src/lib/mail/order-mails.ts`, fonctions pures (commande + réglages → `MailMessage`), textes dans `messages/*.json`, espace `mail` :
  - `orderReceivedMail` (client) : numéro, articles et quantités, total, zone et date promise, et selon le paiement : Mobile Money (numéro, opérateur et titulaire du vendeur, puis bouton vers `/order/{id}` pour déclarer la référence) ou paiement à la livraison. Le lien porte la langue de la commande et l'adresse du site (`siteBase()`).
  - `newOrderVendorMail` (vendeur, en français) : numéro, total, paiement, nom et téléphone, lien vers `/admin/orders/{id}`.
  - `paymentDeclaredVendorMail` (vendeur) : référence déclarée, opérateur, montant, lien vers la commande.
  - `statusMail` (client), pour PAID, SHIPPED (numéro de suivi s'il y en a), DELIVERED, CANCELLED (phrase de remboursement si Mobile Money confirmé), REFUNDED. Aucun e-mail pour PENDING ni pour un statut inchangé.
- **Brancher** avec `after()` : `placeOrder` (client et vendeur), `declarePayment` (vendeur), `markPaid`, `updateOrder` et `cancelOrder` (client, seulement quand le statut a vraiment changé : résultat `"ok"` et statut différent).
- Relire le texte `order.notify` de la page de confirmation : il doit rester vrai.
- **Tests** : unitaires sur chaque fonction (fr, en, mg ; HTML échappé avec un nom `<b>Rakoto</b>` ; montants en ariary ; lien absolu dans la bonne langue) ; navigateur (`e2e/e-mails.spec.ts`) : une commande en Mobile Money crée deux messages dans l'outbox (client et vendeur) ; « Paiement reçu » en crée un ; une erreur d'envoi simulée ne bloque pas la commande.

#### 7.13 Lettre d'information : confirmation et désinscription
- **Schéma** (`NewsletterSubscriber`) : `token String @unique` (32 octets aléatoires en hexadécimal, `randomBytes(32).toString("hex")`), `locale String @default("fr")`, `confirmedAt DateTime?`, `confirmSentAt DateTime?`. Migration : colonnes ajoutées, jeton rempli pour les lignes existantes (`replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')`, 64 caractères hexadécimaux, sans extension), puis `NOT NULL` ; les inscrits existants sont considérés comme confirmés (`confirmedAt = createdAt`), décision de l'architecte : ce sont les essais du propriétaire.
- **Inscription** : `subscribeNewsletter` enregistre la langue, envoie le message de confirmation (lien `/newsletter/confirm/{token}`) au plus une fois par 24 h par adresse ; même réponse à l'écran que l'adresse soit nouvelle, en attente ou déjà confirmée (rien ne révèle qui est inscrit).
- **Pages** : `/newsletter/confirm/[token]` (GET affiche un bouton, POST confirme), `/newsletter/unsubscribe/[token]` (GET affiche un bouton, POST retire l'adresse). Route `POST /api/newsletter/unsubscribe?token=…` pour l'en-tête `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058). Jeton inconnu : même page neutre.
- **Back-office** : colonne « Confirmée » sur la page des inscrits ; l'export CSV ajoute `confirmee` (`oui` / `non`).
- **Textes** : `footer.newsletterText` → désinscription « par le lien de chaque lettre » ; message après inscription : « Vérifiez votre boîte : un e-mail de confirmation vient de partir. »
- **Tests** : unitaires (une seule confirmation en 24 h ; GET ne change rien ; POST confirme puis désinscrit ; jeton inconnu) ; navigateur : inscription → lien lu dans l'outbox → confirmation → désinscription.

#### 7.14 Lettre d'information : rédaction et envoi
- **Schéma** : `NewsletterIssue { id, subject, body, createdAt, sentAt? }` et `NewsletterDelivery { issueId, subscriberId, sentAt, ok Boolean }` (`@@id([issueId, subscriberId])`, suppression en cascade). Migration.
- **Page** `/admin/newsletter/write` : objet et texte (paragraphes séparés par une ligne vide, liens écrits en clair rendus cliquables), aperçu, bouton « M'envoyer un essai » (à `SMTP_USER`), puis « Envoyer aux N inscrits confirmés » avec confirmation. Historique des lettres avec le nombre d'envois réussis.
- **Envoi par lots** : action `sendIssueBatch(issueId): Promise<{ sent: number; remaining: number; stopped?: "quota" | "error" }>`, au plus 10 messages par appel, chacun avec son lien de désinscription et les en-têtes `List-Unsubscribe` ; la page rappelle l'action tant qu'il en reste et affiche la progression ; plafond de 300 envois par 24 h glissantes (compté sur `NewsletterDelivery`) ; un refus de Gmail arrête le lot, la page explique qu'il faudra reprendre plus tard, et la reprise n'envoie jamais deux fois à la même adresse.
- **Tests** : unitaires (lots de 10, reprise sans doublon, plafond de 300, arrêt sur erreur, inscrit non confirmé ignoré) ; navigateur : rédaction, essai, envoi à trois inscrits confirmés, trois messages dans l'outbox avec chacun son lien.

#### 7.15 Prévenir le client par WhatsApp ou par SMS (décidé le 25/11/2026)
Le propriétaire n'a pas de passerelle SMS, et beaucoup de clients à Madagascar n'ont pas WhatsApp : la page d'une commande du back-office propose **les deux**, au choix du vendeur. Rien ne part tout seul : le lien ouvre WhatsApp (application ou WhatsApp Web) ou l'application SMS du téléphone du vendeur, message déjà écrit, et le vendeur appuie sur Envoyer. Coût : celui de son forfait.
- **Créer** `src/lib/notify-links.ts`, fonctions pures :
  - `internationalPhone(phone: string): string | null` : numéro enregistré (forme nationale `034 12 345 67`) → `261341234567` ; `null` si ce n'est pas un numéro malgache valide (réutiliser la normalisation de `src/lib/address.ts`).
  - `customerMessage(order, locale, siteBase): string` : texte court selon le statut (en attente de paiement Mobile Money, payée, expédiée avec numéro de suivi, livrée, annulée), dans la langue de la commande (`Order.locale`, tâche 7.11), avec le numéro de commande et le lien `/order/{id}`. Textes dans `messages/*.json` (espace `admin.notify`), **160 caractères au plus** hors lien pour tenir dans un SMS, et sans caractère hors de l'alphabet GSM (â, ê, î, ô, guillemets typographiques) qui ferait passer le SMS à 70 caractères.
  - `whatsappLink(phone, text)` → `https://wa.me/261341234567?text=…` ; `smsLink(phone, text)` → `sms:+261341234567?&body=…` (forme comprise par Android et iPhone). Texte encodé par `encodeURIComponent`.
- **Page d'une commande** (`src/app/[locale]/admin/orders/[id]/page.tsx`), carte « Client » : deux liens-boutons « WhatsApp » et « SMS » (`buttonVariants`, `target="_blank"` pour WhatsApp seulement), et le message affiché en dessous pour que le vendeur le relise. Numéro invalide : pas de boutons, une phrase l'explique.
- **Tests** : unitaires (numéros `034 12 345 67`, `+261 34 12 345 67`, `0341234567`, numéro invalide ; liens encodés ; longueur et alphabet GSM vérifiés pour chaque statut dans les trois langues) ; navigateur : sur une commande du seed, les deux liens ont la bonne adresse et le bon texte (sans les ouvrir).

#### Mise en ligne de la 7B
1. Lot entier sur `preview`. Contrôle en ligne de l'aperçu (`npm run test:prod`).
2. **Essai réel** (propriétaire et architecte) : « M'envoyer un essai » depuis le back-office de l'aperçu, puis une commande à la livraison avec l'adresse personnelle du propriétaire, qui vérifie la réception, le dossier des indésirables et l'affichage sur téléphone ; inscription à la lettre, confirmation, désinscription. Commande annulée ensuite.
3. Fusion dans `main` (15 crédits) avec le correctif 7.10. Le propriétaire met `contactEmail` à jour dans les réglages de la production.

### 7.18 Variantes de produit et tailles du t-shirt (décidée le 28/11/2026)
Le propriétaire a choisi l'option complète : de vraies variantes en base (`ProductVariant`) avec stock suivi par taille, en commençant par le T-shirt Essentiel blanc (`S`, `M`, `L`, `XL`).
- **Schéma et migration `6_variantes`** : table `ProductVariant { id, productId, label, stock, position }` (`@@unique([productId, label])`), colonnes `OrderItem.variantId` (`SetNull`) et `OrderItem.variantLabel`. La migration répartit de façon idempotente le stock existant de `t-shirt-essentiel-blanc` entre `S` (25/120), `M` (40/120), `L` (35/120) et `XL` (le reste).
- **Invariant de stock** : dès qu'un produit a au moins une variante, `Product.stock` vaut la somme des stocks de ses variantes (maintenu par `saveProduct`, `reserveStock`, `releaseStock` et `write-catalog.mjs`). Sans variante, le comportement du produit reste inchangé.
- **Panier, commande, stock et e-mails** : `CartEntry` porte `v?: string`, `lineKey` combine `v` et `c` (`id@v:c`), deux tailles d'un même dessin restent deux lignes distinctes. `reserveStock` et `releaseStock` acquièrent les verrous dans l'ordre `Product` par `productId` croissant puis `ProductVariant` par `variantId` croissant. L'e-mail client et l'avis vendeur nomment la taille (`itemDisplayName`).
- **Boutique et back-office** : sélecteur de taille obligatoire sur la fiche (partagé entre les onglets Photos et Personnaliser, pas d'envoi de fichier si aucune taille n'est choisie, tailles à stock 0 désactivées), rappel de la taille dans le panier, la commande, la confirmation et le détail admin ; gestion dynamique des tailles et bouton « Préremplir S, M, L, XL » dans le formulaire produit, détail des stocks dans la liste des produits et alertes par taille dans le tableau de bord.

### 7.19 Tailles du Short en coton Tsara (décidée le 28/11/2026)
Suite de la tâche 7.18 sur le second vêtement déjà publié : ajout des tailles `S`, `M`, `L`, `XL` sur le **Short en coton Tsara** (`short-en-coton-tsara`), avec répartition `S : 12`, `M : 20`, `L : 18`, `XL : 10` sur le stock initial de 60.
- **Catalogue et migration `7_tailles_short`** : variantes ajoutées dans `prisma/catalog.mjs`, puis migration de données seule `7_tailles_short` (répartition proportionnelle idempotente sans effet sur une base vide ni écrasement des tailles déjà saisies dans le back-office).
- **Tests** : `demo-catalog.test.ts`, `migrations.test.ts` (application réelle et idempotence de `7_tailles_short`) et `e2e/tailles.spec.ts` (refus sans taille, taille conservée entre onglets, ajout personnalisé au panier, accessibilité et 320 px).

### 7C et 7D (à détailler quand le propriétaire les demande)
- **7C Mobile Money par API** : il faut les comptes marchands MVola, Orange Money et Airtel Money.
- **7D Avant d'annoncer le site** :
  - mentions légales complètes (NIF, STAT, adresse) ;
  - conditions de retour sans contradiction avec la personnalisation ;
  - texte « Qui sommes-nous » ;
  - relecture finale du malgache.

---

## Phase 8 — Redesign de la boutique et de la marque (décidée le 09/12/2026)

Le propriétaire trouve que le site « fait design de 2012 » et demande un redesign complet de la boutique et de la marque, logo et palette compris, mené comme dans une vraie équipe de design. Travail directement sur `preview` (décidé le 09/12/2026 : ses déploiements ne coûtent aucun crédit). Conséquence : tant que la phase 8 n'est pas finie, **ne pas fusionner `preview` dans `main`**, sinon un redesign à moitié fait part en ligne. Un correctif urgent pour le site en ligne se fait sur une branche partie de `main`, puis est reporté sur `preview`.

**Décisions du propriétaire (09/12/2026)** : spécialiste de l'objet personnalisé, le reste du catalogue en complément ; moderne et attirant, minimaliste mais original, oser ; on garde Alarobia et l'idée du marché ; images générées par Nano Banana 3 dans Google Flow par le propriétaire, sur consignes écrites par Claude ; la boutique seulement, pas le back-office. Diaspora : cible secondaire, Madagascar d'abord. Ton : « vous » principalement. Référence : le concept « Velour » (Dribbble), minimaliste avec du style, pas de cases carrées partout.

**Méthode** : on n'écrit pas de code d'interface avant que la direction (8.4) et les maquettes fil de fer (8.7) soient validées. Chaque étape de design se termine par un livrable que le propriétaire valide. Les planches et les maquettes sont présentées en pages privées (artefacts), les décisions écrites dans `docs/redesign/`. Skills : `frontend-design` (direction, clichés, critique sur capture d'écran), `logo-design` (logo, essais, planches, déclinaisons), `writing-plans` (détail des tâches de construction).

### Contraintes propres à la phase 8
- Celles de tout le plan (trois langues, 320 px, AA, `prefers-reduced-motion`, Android modeste et 3G) et de `CLAUDE.md`, y compris la liste des clichés à ne pas refaire.
- **Back-office** : redessiné lui aussi (maquettes validées le 24/12/2026). D'ici là, il partage `globals.css`. Les nouveaux jetons ne doivent pas le rendre illisible : contrôle sur captures à chaque changement de jetons.
- **Polices** : toute nouvelle famille ou largeur demande son sous-ensemble (`scripts/police-archivo.py` comme modèle), ses polices de remplacement calibrées (`fallback-font.test.ts`) et l'import depuis la page pour rester dans le CSS écrit dans le HTML (`e2e/performance.spec.ts`).
- **Poids** : le catalogue ne doit pas peser plus qu'avant le redesign. L'accueil, plus riche, a son propre budget (463 ko, `e2e/performance.spec.ts`).
- **Images** : le propriétaire les génère dans Google Flow (Nano Banana 3, gratuit) à partir des consignes de Claude, et les dépose dans `docs/redesign/images/recues/`. Aucune clé d'API. Images optimisées (WebP ou AVIF, `next/image`) avant d'entrer dans `public/`.
- **Envois sur GitHub** : `preview` reçoit les lots vérifiés (0 crédit) ; `main` seulement à la demande du propriétaire, une fois la phase finie.

### 8.0 Audit du design actuel (fait le 09/12/2026)
- **Livrable** : `docs/redesign/audit.md` et captures dans `docs/redesign/audit/`.

### 8.1 Brief créatif
- **Livrable** : `docs/redesign/brief.md` : positionnement, cibles, promesse, principes, garde-fous, ce qu'on garde et ce qu'on jette, critères de réussite mesurables.
- **Fin** : brief validé par le propriétaire, questions ouvertes tranchées. `CLAUDE.md` (description du projet et règles de design) mis à jour en conséquence.

### 8.2 Plateforme de marque et ton
- **Livrable** : `docs/redesign/marque.md` : promesse, personnalité (trois adjectifs, et leur contraire à éviter), ton en fr, en et mg (vouvoiement ou tutoiement), place du marché et du mercredi dans la marque, 5 à 10 accroches candidates.
- **Fin** : validé par le propriétaire.

### 8.3 Consignes d'images pour Nano Banana 3 (Google Flow)
- **Fichiers** : `docs/redesign/images/consignes.md` (règles communes : lumière, cadrage, matières, ce qu'on refuse ; puis une consigne par image, numérotée, avec format et usage), `docs/redesign/images/recues/` (images déposées par le propriétaire, nommées par le numéro de la consigne).
- **Circuit** : Claude écrit les consignes en anglais (langue la mieux suivie par le modèle), le propriétaire génère dans Flow et dépose les images, Claude les relit sur le fond (mains, texte lisible, objet fidèle, pas de cliché) et réécrit la consigne si besoin.
- **Fin** : une première série reçue, relue, et les corrections de consigne notées dans le fichier.

### 8.4 Trois directions d'identité
- **Méthode** : skill `logo-design` (brief, idées, choix du type de marque, SVG géométrique, essais) et skill `frontend-design` (plan de jetons, relecture contre les clichés avant de dessiner).
- **Chaque direction** : un logo (complet et pictogramme), une palette de 4 à 6 couleurs nommées avec contrastes mesurés, un couple de polices (avec leur poids en ko), deux ou trois images Nano Banana 3 générées sur les consignes de 8.3, et une application, le premier écran mobile de l'accueil et de la fiche produit.
- **Essais du logo** : 16 px, une couleur, en négatif, sur photo.
- **Livrable** : une planche par direction en page privée, plus `docs/redesign/directions.md`.
- **Fin** : le propriétaire choisit une direction (ou un mélange argumenté).

### 8.5 Identité finale et charte
- **Fichiers** : `src/components/logo.tsx`, `src/app/icon.svg`, `src/app/apple-icon.png`, `public/og.png` (et son générateur), `docs/redesign/charte.md`, fichiers sources du logo dans `docs/redesign/logo/`.
- **Livrable** : logo en trois versions (complet, pictogramme seul, une couleur), palette, typographie, règles d'usage des images et du logo.
- **Fin** : essais du logo repassés sur la version finale, charte validée.

### 8.6 Design system en code
- **Avant tout changement** : mesure de référence du poids et des temps (`scripts/poids-pages.mjs`, `scripts/mesure-telephone.mjs`), notée dans `PROGRESS.md`.
- **Fichiers** : `src/app/globals.css` (jetons : couleurs, échelle typographique, espacements, rayons, mouvement), `src/app/fonts/`, `src/components/ui/` (composants rhabillés), une page de référence des composants visible seulement en développement.
- **Tests** : un test Vitest vérifie le contraste AA de chaque paire texte/fond déclarée dans les jetons ; `fallback-font.test.ts` et `e2e/performance.spec.ts` passent.
- **Fin** : page de référence revue sur captures ; back-office contrôlé sur captures.

### 8.7 Parcours et maquettes fil de fer
- **Écrans** : accueil, catalogue, fiche produit avec personnalisation, panier et commande, à 390 px puis 1440 px. Organisation des rayons revue (les objets personnalisables d'abord).
- **Livrable** : maquettes fil de fer en page privée, parcours « découvrir → personnaliser → commander » écrit dans `docs/redesign/parcours.md`.
- **Fin** : validé par le propriétaire. Les tâches 8.8 sont alors détaillées avec le skill `writing-plans`.

### 8.8 Construction, page par page
Une tâche par lot, chacune confiée à `developpeur` puis vérifiée par `verificateur` (tests à jour, trois langues, captures à 320, 390, 768 et 1440 px), un commit par lot :
- **8.8a** En-tête, navigation mobile, pied de page.
- **8.8b** Accueil.
- **8.8c** Catalogue et carte produit.
- **8.8d** Fiche produit et personnalisation.
- **8.8e** Panier, commande, confirmation.
- **8.8f** Compte, connexion, inscription, aide, « Qui sommes-nous », mentions légales, 404.

### Suite de la phase 8 (découpage proposé le 25/12/2026, à valider)

Une conversation par partie, d'après les maquettes validées. Remplace 8.8c à 8.8f.

| Partie | Contenu | Base de données | Dépend de |
| --- | --- | --- | --- |
| A. Schéma commun | Migration unique et réglages de la fiche produit dans l'administration | Stock par taille et couleur, surface imprimable par objet et taille, prix et jours par technique, format des créations, étape « Fabriquée » par objet | rien |
| B. Catalogue | Catalogue, fiche sans personnalisation, « Offrir », « Ce mercredi » | Produit du mercredi au plus | rien |
| C. Compte et pages d'information | Connexion, compte, aide, « Qui sommes-nous », mentions, 404 | rien | rien |
| D. L'établi | Textes, photos, dessins, formes, broderie, tressage, prix en direct | lit A | A |
| E. Commande et suivi | Panier, commande, confirmation, suivi, date promise avec fabrication | cadeau, sinon lit A | A |
| F. Administration | Écrans restants, dont « À fabriquer » | lit A | A ; « À fabriquer » finit après D et E |

A, B et C avancent en parallèle, puis D, E et F. Seule A touche au schéma commun ; B et E ajoutent chacune leur petite migration, fusionnées l'une après l'autre.

**Ce que A laisse aux suivantes** (faite le 25/12/2026) :
- **D, L'établi** : lire `techniquesOf(produit)` (prix, jours, barème de broderie), `embroideryCents`, `printAreaFor(produit.printAreas, taille)` (millimètres ; null : pas encore mesurée), `colorsOf` / `sizesOf` / `findVariant` (une case à 0 retire la taille dans cette couleur). Enregistrer la création dans `Customization.data` avec `format` à 2, relue par `lireCreation` (`src/lib/creations/format.ts`). Le serveur doit calculer lui-même la surface de fil : une surface envoyée par le navigateur permettrait de choisir son prix. Le moteur remplace « @ » par le prénom : à neutraliser dans un texte de client. `customizerOptions` rend null quand l'impression est coupée, à retirer avec l'outil actuel, ainsi que la phrase d'attente près de « Broderie ».
- **E, commande** : ajouter `makingDays(techniques, employées)` à la date promise, remplir `OrderItem.makeBy`.
- **F, administration** : `OrderItem.madeAt` (objet coché) et `Order.readyAt` (commande validée, seulement quand tous les objets sont cochés). Rien ne les remplit encore. Liste des produits et barre noire à refaire d'après les maquettes ; la fiche produit est faite.

### 8.9 Photos produit Nano Banana 3
- Photos des produits publiés et personnalisables d'abord : une vue studio dans la nouvelle direction, une vue en situation avec la personnalisation visible.
- **Fin** : images optimisées, poids des pages dans le budget de 8.6.

### 8.10 Recette et mise en ligne
- Critères de réussite du brief vérifiés un par un (dont le test des 5 secondes fait par le propriétaire), suite complète de tests, mesure en 3G comparée à la référence de 8.6.
- Gabarits des réseaux sociaux (skill `post-reseaux`) et images de profil passés à la nouvelle identité.
- Fusion dans `preview` (aperçu en ligne), puis dans `main` à la demande du propriétaire.

---

## Ce que ce plan ne fait pas

- Pas de place de marché à plusieurs vendeurs : un seul vendeur, le propriétaire.
- Pas de modèles 3D importés (fichiers GLB) dans un premier temps : quatre gabarits intégrés. L'import pourra s'ajouter ensuite.
- Variantes à plusieurs axes (par ex. couleur × taille en grille) : un seul axe (`ProductVariant.label`) est pris en charge en 7.18.
