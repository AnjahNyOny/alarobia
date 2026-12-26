# Collection « univers » : produits et architecture

Écrit par Claude le 26/12/2026. Les prix ne sont pas fixés : ils se proposent au propriétaire à l'étape 5.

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
