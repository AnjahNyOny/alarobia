# Suite : la collection « univers » entre dans la boutique

Point de reprise écrit le 26/12/2026, mis à jour le 30/12/2026.

**Où on en est (30/12/2026)** : les onze produits de la collection, le sweat col rond devant et dos et le T-shirt enfant se personnalisent dans L'établi. Tous en brouillon, stock à zéro, sans fournisseur. Les 22 designs sont dans L'établi (étape 4). Treize images de la planche sont sur les nouvelles photos ; les neuf autres gardent celles de `public/objets` et sont utilisables ainsi.

**Prochaine tâche (demandée par le propriétaire le 30/12/2026)** : alléger les images de l'accueil. En 3G lente, elles pèsent 558 ko (222 en novembre, sur l'ancien accueil) et la page 941 ko (577) ; le plus grand élément s'affiche à 5,6 s (5,4). Mesures dans `PROGRESS.md`, journal du 30/12/2026.

- Commencer par lister les images reçues avec leur poids et leur taille d'affichage (`scripts/poids-pages.mjs`, `scripts/mesure-telephone.mjs`). En 3G lente, Chrome élargit la zone de chargement différé : il télécharge plus d'images que `poids-pages.mjs` n'en voit.
- Fichiers : `src/components/home/`, `src/components/creations/creation.tsx` et `creation-vivante.tsx` (`sizes`, `priority`), `scripts/creations.mjs`, `next.config.ts` (largeurs).
- Ne pas changer l'allure validée de la page. Comparer des captures avant et après, puis resserrer le budget de l'accueil (`e2e/performance.spec.ts`, 494 ko).

**À faire ensuite** : reprise de la recette 8.10 (budgets de poids, test des 5 secondes, vrai téléphone). Mesure en 3G et réunion dans `preview` faites le 30/12/2026. Chrome et les parcours Safari sont passés le 30/12/2026, et un design a été ouvert dans Safari sur chacun des nouveaux objets.

**Au propriétaire, sur la base en ligne** (une fois le code en ligne) : ajouter les produits avec `prisma/ajouter-produits.mjs` (montre d'abord, écrit avec `--ecrire`) ; passer la forme du T-shirt Kely à « T-shirt enfant » dans le back-office ; mesurer les surfaces en millimètres pour ouvrir la broderie ; relire le malgache.

**Tranché le 30/12/2026** : la taille de départ de l'idée « prénom » reste comme elle est, prix brodé compris. Tissus sombres : relief « léger ». Badge et sous-verre imprimés en rond, jusqu'au bord ; leur surface se saisit en diamètre entier.

**Photos vierges** : Gemini Neon n'est plus disponible (abonnement AI Pro arrêté), `scripts/univers/vierges.mjs` échoue donc. Google Flow le remplace, piloté dans le Chrome du propriétaire par l'extension Claude (Nano Banana 3, 0 crédit par image le 30/12/2026) : mêmes consignes, une image à la fois, demander d'abord l'accord du propriétaire. Ranger l'image en WebP dans `vierges/`, puis `detourer.mjs` et `objets.mjs`. `detourees/` n'est pas suivi par git : le refaire sur une autre machine.

## Décidé par le propriétaire (26/12/2026)

- Les 22 designs sont validés et seront **tous utilisés**.
- Les photos d'objets vierges se font avec **Gemini Neon, piloté par Claude** avec `agy`.
- **Remplir le catalogue** avec ces produits, même ceux qu'il n'a pas encore : il trouvera comment les acheter et les proposer.
- La méthode est validée et sert désormais à **toute recherche de style** (voir plus bas).

## Piloter Gemini Neon (marchait jusqu'au 27/12/2026, plus d'abonnement depuis)

`agy` n'est pas dans le PATH : l'appeler par `~/.gemini/bin/agy`. Une image demande environ 40 s et sort en 1024 × 1024. Lancer depuis un dossier vide ; les permissions limitées suffisent, ne pas ajouter `--dangerously-skip-permissions`.

```bash
mkdir -p <dossier vide> && cd <dossier vide>
~/.gemini/bin/agy --model gemini-4-neon-medium --mode accept-edits --print-timeout 150s -p "Generate exactly one image with your image generation tool and save it in the current directory as tshirt-oversize-noir.png. Do not write code, do not draw it with a script. Image: e-commerce product photo of a blank black oversized heavyweight cotton t-shirt, back view, ghost mannequin laid perfectly flat and symmetrical, facing the camera straight on, whole garment visible with margin, soft even studio light that keeps the folds visible, plain pure white background, no logo, no text, no label, no person, no hanger. Square, highest resolution available. When done, reply only with the file path and its pixel size."
```

Résultat : `vierges/tshirt-oversize-noir.png`, propre, plus net que les photos de `public/objets` (500 à 700 px). Neon fait l'objet **vierge** ; le dessin et le prénom restent posés par notre code, pour que l'orthographe et le motif soient exacts. Le fond gris ou blanc se détoure mal (ombres de la même couleur) : `vierges.mjs` demande un fond vert. Deux ou trois lancements à la fois au plus. Ne mettre aucune donnée personnelle dans une consigne. Regarder chaque image avant de l'employer.

## À faire, dans l'ordre

1. **Lister les produits** : les objets des 22 designs dans leurs couleurs (T-shirt noir, sable, marine, rose ; sweat noir et vert ; tote écru et blanc ; mug blanc et magique ; coque, tapis, gourde, coussin, casquette, tablier, carnet, polo, affiche encadrée), puis d'autres objets utiles.
2. **Photos vierges avec Neon**, face et dos pour les vêtements, même cadrage d'une couleur à l'autre ; détourage, puis `public/objets/` et `src/lib/creations/objets.ts` (dimensions, zone d'impression).
3. **Refaire les 22 images** sur ces photos (`scripts/univers/collection.js`).
4. **Designs dans L'établi** : le prénom doit y être modifiable. Le moteur du site ne connaît que textes, formes, dessins à plat et photos ; les designs univers emploient des filtres et des polices en plus. Choisir l'architecture avant de coder. Contraintes : poids des pages (`e2e/performance.spec.ts`), prix d'une broderie, fichier d'impression du vendeur (`peindreImpression`), katakana du prénom.
5. **Catalogue** : `prisma/catalog.mjs`, trois langues, rayons par univers à étudier. Prix à proposer au propriétaire. Un ajout dans ce fichier ne change pas la base de production, déjà initialisée : prévoir comment y ajouter les produits.
6. **Juge** : un agent indépendant note les images, comme la première fois.
7. Tests, captures, `PROGRESS.md`, un commit par tâche.

Écarts connus relevés par le juge : personnages en pied et en action, sport, K-pop, super-héros, Paris, Séoul, Londres.

## À demander au propriétaire avant la mise en ligne

Tranché le 26/12/2026 : prix de `PRODUITS.md` acceptés ; un produit sans fournisseur reste en brouillon. Restent les délais et les relectures.

- Délais de fabrication.
- Relecture du japonais et du malgache.

## La méthode de recherche de style

1. Regarder ce qui se vend (Pinterest : la recherche du propriétaire, puis deux ou trois voisines) et noter les codes : composition, encres, lettres, support. Ne reprendre aucune image.
2. Dessiner des designs originaux dans ces codes, en code (`scripts/univers/`), avec un vrai prénom, sans personnage, logo ni titre sous licence.
3. Les poser sur des photos d'objets et les regarder en grand ; corriger.
4. Les faire juger par un agent indépendant : note, défauts situés, ressemblances avec des œuvres protégées, refus.
5. Corriger les refus, faire rejuger, puis montrer la planche au propriétaire, qui tranche.
