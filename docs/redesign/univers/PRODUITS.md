# Collection « univers » : produits et architecture

Écrit par Claude le 26/12/2026. Prix validés par le propriétaire le 26/12/2026.

## Produits

Un objet = une photo blanche par face, teintée par le moteur dans chaque couleur ; seule la tasse noire a sa propre photo. Consignes de prise de vue : `scripts/univers/vierges.mjs`.

| Objet | Designs | Couleurs montrées | Au catalogue aujourd'hui |
| --- | --- | --- | --- |
| T-shirt coupe ample, devant et dos | anime-heroine, manga-regards, film-kaiju, musique-tournee, saga-lunes, serie-survie, style-chrome | noir, sable, écru, marine, rose | T-shirt Essentiel, en blanc seulement |
| Sweat à capuche, devant et dos | anime-mecha, ville-brooklyn | noir, vert | Rivotra, en blanc seulement |
| Tote | anime-magique, roman-kraken | blanc, écru | Lamba, en blanc |
| Tasse | jeu-rpg | blanc | Vato |
| Tasse noire | film-reveil | noir | Mug magique |
| Coque | ville-tokyo | impression intégrale | oui |
| Tapis de souris | jeu-versus | impression intégrale | oui |
| Gourde | pays-rio | blanc | Forêt |
| Coussin | serie-saison | impression intégrale | oui |
| Casquette | marque-garage | écru | oui, en blanc |
| Tablier | marque-ramen | marine | oui, en blanc |
| Carnet | roman-dracula | bordeaux | oui, en blanc |
| Polo | societe-polo | bleu nuit | Vohitra, en blanc |
| Affiche encadrée | pays-lucha | impression intégrale | **nouveau** (la maquette employait la plaque) |

Objets ajoutés pour remplir le catalogue, tous **nouveaux** : sweat col rond, T-shirt enfant, bob, bonnet, gobelet isotherme, trousse, plaid, sous-verre, badge, grand tapis de bureau.

## Prix (validés le 26/12/2026)

Placés par rapport aux prix actuels du catalogue, sans connaître les prix d'achat : à vérifier avec le fournisseur. Prix de l'objet nu ; l'impression s'ajoute, comme aujourd'hui.

| Nouveau produit | Prix | Impression | Repère dans le catalogue |
| --- | --- | --- | --- |
| T-shirt coupe ample | 35 000 Ar | 5 000 Ar | T-shirt Essentiel 25 000 Ar |
| Sweat col rond | 60 000 Ar | 6 000 Ar | Sweat à capuche 68 000 Ar |
| Affiche encadrée | 38 000 Ar | 4 000 Ar | Plaque souvenir 38 000 Ar |
| Bob | 26 000 Ar | 4 000 Ar | Casquette 24 000 Ar |
| Bonnet | 22 000 Ar | 4 000 Ar | Casquette 24 000 Ar |
| Gobelet isotherme | 48 000 Ar | 4 000 Ar | Gourde 45 000 Ar |
| Trousse | 15 000 Ar | 3 000 Ar | Tote 18 000 Ar |
| Plaid | 65 000 Ar | 8 000 Ar | Sweat 68 000 Ar |
| Sous-verre | 6 000 Ar | 2 000 Ar | Tasse 12 000 Ar |
| Badge | 4 000 Ar | 1 500 Ar | Porte-clés 12 000 Ar |
| Grand tapis de bureau | 45 000 Ar | 5 000 Ar | Tapis de souris 18 000 Ar |

Le T-shirt enfant existe déjà (Kely, 20 000 Ar) : seul son objet dans L'établi change (gabarit `kidstshirt`). En ligne, le propriétaire change sa forme dans la fiche produit du back-office ; ne pas lancer `sync-custom-products.mjs` pour cela, il réécrit les autres fiches et les met en ligne.

Un produit sans fournisseur reste en brouillon, stock à zéro (décision du même jour). Textes et prix dans `prisma/catalog-univers.mjs`, pas encore réunis à `catalog.mjs`. Mise en base : `node --env-file=.env.secrets.local prisma/ajouter-produits.mjs`, à lancer par le propriétaire ; il montre d'abord, puis ajoute avec `--ecrire`, et laisse de côté les produits sans photo. Chaque objet a son gabarit. Les onze produits sont prêts depuis le 30/12/2026, et le T-shirt enfant a le sien (photos par `scripts/univers/detourer.mjs`, puis `objets.mjs`). La broderie est possible sur les textiles, coupée au départ ; elle demande les surfaces en millimètres.

## Architecture dans L'établi (étape 4)

Trois voies étudiées :

1. Redessiner les 22 designs avec les calques du moteur (textes, formes, dessins). Écartée : trames, usure, découpes et dégradés n'y existent pas, le résultat validé serait perdu.
2. Livrer le SVG et son code au navigateur. Écartée : poids du JavaScript, filtres lents sur téléphone et rendus autrement par Safari.
3. **Retenue** : le dessin est une image transparente fabriquée à l'avance, et le prénom reste un texte vivant posé dans sa boîte.

Un nouveau genre de calque, `univers` : `{ type: "univers", design, textes, taille, x, y, rotation }`.

- `src/lib/creations/univers.ts` décrit chaque design : proportions, et pour chaque texte modifiable sa boîte, sa police, son encre, son contour, l'étirement permis, sa longueur maximale. Les mêmes données servent à `scripts/univers/` : une seule source pour la maquette et pour L'établi.
- Images dans `public/univers/` : dessous et, quand un élément passe devant le prénom, dessus. Deux tailles : écran (800 px) et impression (2 400 px), cette dernière chargée seulement par `peindreImpression`.
- L'usure d'un prénom est un masque commun, pas un filtre SVG.
- Katakana : transcription automatique du prénom, à faire relire. Un prénom que la règle ne sait pas transcrire laisse la place vide plutôt que fausse.
- **Broderie** : un calque `univers` ne se brode pas ; comme une photo, il est imprimé même sur une face brodée. Le prix du fil ne le compte donc pas (`fil.ts` le saute, `faces.ts` et `prix.ts` le traitent en impression). Le garage et le polo, montrés brodés, sont à refaire avec les calques ordinaires.
- **Prix** : celui d'une impression ; ce n'est pas une photo du client, il ne compte pas dans les photos en plus.
- **Poids** : vignettes fabriquées à l'avance (environ 160 px), chargées à l'ouverture de l'onglet seulement ; aucune police de plus tant qu'un design n'est pas posé. Budgets de `e2e/performance.spec.ts` inchangés.
- **Format** : le format reste 2, un genre de calque en plus ; paniers et commandes passés restent lisibles. Le nettoyage n'est pas concerné, aucun fichier du client n'est cité.
