# Suite : la collection « univers » entre dans la boutique

Point de reprise écrit le 26/12/2026.

**Où on en est (26/12/2026, soir)** : étape 1 faite (`PRODUITS.md`, avec l'architecture de l'étape 4). Étape 2 commencée : T-shirt devant et dos, tote et polo photographiés. Étape 3 : dix images sur 22 refaites sur ces photos, les douze autres montrent encore les anciennes. Étape 4 écrite et relue, **pas committée** (fichiers modifiés de `src/`, `messages/`, `scripts/univers/`, plus `public/univers/` et `e2e/univers.spec.ts`).

**Tests en pause à la demande du propriétaire (26/12/2026, 18 h 35, Mac trop chargé, charge de 184)** : ne pas les relancer sans son accord. La suite navigateur a été coupée en route : 120 parcours réussis, 6 en échec, le reste pas joué. À rejouer seuls d'abord, machine au repos, pour savoir si c'est la lenteur ou un vrai défaut :
`accessibilite.spec.ts:221`, `admin-commandes.spec.ts:153`, `compte.spec.ts:72`, `admin-produits.spec.ts:271` (polices de L'établi reçues par le back-office), `accueil.spec.ts:67` et `:98`. Les plus suspects sont `admin-produits:271` et `accueil:67`, qui touchent aux polices et aux idées. Pas encore joués : `univers.spec.ts`, `performance.spec.ts` (budgets de poids). Aussi à contrôler : un 404 sur un morceau de JavaScript, vu en développement seulement.

**Quota de Neon** : une dizaine d'images, puis refus : cinq heures annoncées d'abord, puis encore douze (essai du 26/12 à 23 h 11, recharge annoncée le 27/12 vers 11 h 40, « Individual quota reached »). `node scripts/univers/vierges.mjs` ne refait que ce qui manque et s'arrête seul au quota : le relancer jusqu'à ce qu'il annonce « 0 à faire ». Ensuite `node scripts/univers/detourer.mjs`, regarder les photos, puis changer `photo` et `zone` dans `scripts/univers/collection.js` et lancer `node scripts/univers/fabriquer.mjs [filtre]`.

## Décidé par le propriétaire (26/12/2026)

- Les 22 designs sont validés et seront **tous utilisés**.
- Les photos d'objets vierges se font avec **Gemini Neon, piloté par Claude** avec `agy`.
- **Remplir le catalogue** avec ces produits, même ceux qu'il n'a pas encore : il trouvera comment les acheter et les proposer.
- La méthode est validée et sert désormais à **toute recherche de style** (voir plus bas).

## Piloter Gemini Neon (essayé, marche)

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
