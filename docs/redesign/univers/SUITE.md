# Suite : la collection « univers » entre dans la boutique

Point de reprise écrit le 26/12/2026, mis à jour le 30/12/2026.

**À faire en premier (noté le 30/12/2026)** : préparer pour L'établi les six objets qui ont leur photo : T-shirt coupe ample (devant et dos), sweat col rond, bob, bonnet, gobelet, trousse. Pour chacun : photo de `detourees/` vers `public/objets/`, dimensions et zone d'impression dans `src/lib/creations/objets.ts`, gabarit du produit, puis `prisma/catalog-univers.mjs`. Tout reste en brouillon, stock à zéro, sans fournisseur. Proposé au propriétaire, qui a répondu « tu continues après » le `/clear`. Tâche pour `developpeur`, à cadrer d'abord (`PRODUITS.md`, architecture).

Ensuite : Safari et suite Chrome complète sur ce code, 3G, réunion dans `preview`. Question ouverte au propriétaire : garder la nouvelle taille de l'idée « prénom », plus chère à broder ? Branche `recette-8.10` envoyée sur GitHub le 30/12/2026.

**Où on en est (30/12/2026)** : étape 1 faite (`PRODUITS.md`). Étape 4 écrite, testée et committée. Étape 3 : treize images sur 22 sont sur les nouvelles photos ; les neuf autres gardent les photos de `public/objets` et sont utilisables ainsi. Le nouveau tapis est trop allongé pour `jeu-versus`, presque carré : il garde l'ancien.

**Gemini Neon n'est plus disponible (30/12/2026)** : le propriétaire n'a plus l'abonnement AI Pro, `agy` ne propose plus que Helium et Hydrogen. `scripts/univers/vierges.mjs` échoue donc (« not recognized as a known model »). Ne pas passer à un autre modèle sans son accord. Photos manquantes :
- déjà remplacées par celles du site : casquette, sweat (et dos), tasse (et noire), tablier, coque, dos du polo ;
- **sans aucune photo, produits bloqués** : affiche encadrée, plaid, sous-verre, badge, grand tapis de bureau ;
- dos du sweat col rond et du T-shirt enfant : sans eux, ces objets ne se personnalisent que devant.

Pour les obtenir : photos du propriétaire ou du fournisseur, ou images qu'il génère lui-même avec les consignes de `vierges.mjs`, posées dans `vierges/` sous le même nom, puis `detourer.mjs`.

**Tests repris le 30/12/2026, avec l'accord du propriétaire** : détail dans `PROGRESS.md`, même date. Restent Safari sur ce code, et un 404 sur un morceau de JavaScript, vu en développement seulement.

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
