# Audit du design actuel (09/12/2026)

Regard critique sur la boutique telle qu'elle est sur `preview` au commit `f44821d`, avant la phase 8 (redesign). Captures prises en local (Pixel 7 et 1440 px), dans `audit/`. Le rond « N » en bas à gauche est l'indicateur du serveur de développement de Next, il n'existe pas en ligne.

Verdict du propriétaire : « on dirait un design de 2012 ». L'audit cherche pourquoi.

## Marque

| Constat | Pourquoi c'est un problème | Capture |
| --- | --- | --- |
| Palette indigo, latérite et jaune raphia sur blanc | C'est la palette des boutiques en ligne de 2018-2020 (marine, rouille, moutarde) : c'est elle qui date le site. | `home-desktop.jpg` |
| Le jaune porte quatre sens : bandeau promo, onglet actif, « aujourd'hui », badge « Nouveau », encart de personnalisation | Plus rien ne ressort, puisque tout ressort. | `perso-desktop.jpg` |
| Logo : étiquette de prix « Ar » | Se lit d'abord comme un autocollant de soldes ; « Ar » peut se lire « AR » (réalité augmentée). Le nom est Archivo étroite grasse tapée en minuscules : rien n'est dessiné, rien n'appartient à la marque. | `home-mobile-fold.jpg` |
| Typographie : Archivo étroite grasse pour tous les titres | Voulue « enseigne de marché », rendue « titre de presse sportive ». Sur mobile, le titre de l'accueil prend tout le premier écran. | `home-mobile-fold.jpg` |
| Photos : maquettes d'objets blancs sur fond beige, toutes au même cadrage | Le plus gros problème. Le site ressemble à un modèle de démonstration : aucun lieu, aucune personne, aucun objet personnalisé en situation, rien de Madagascar. | `catalogue-mobile.jpg` |

## Interface

- **En-tête trop chargé** : bandeau jaune, en-tête, barre de rayons, soit environ 140 px avant le contenu sur ordinateur, et 11 % de l'écran sur mobile pour le seul bandeau et l'en-tête.
- **Accueil** : le premier écran mobile montre un titre, un paragraphe et un bouton. La personnalisation, ce qui distingue Alarobia, n'apparaît qu'au deuxième écran.
- **Frise de la semaine** : bonne idée, rendu de widget de réservation (cases pleines indigo et jaune).
- **Cartes produit** : identiques, toutes marquées « Nouveau » (le badge ne dit plus rien), cœur sur chaque carte. « Nouveautés » et « Les plus demandés » montrent les mêmes produits. Plusieurs cartes de l'accueil sans photo pendant la capture (chargement différé à vérifier).
- **Rayons** : la liste affiche « Épicerie : 2 articles », « Soin : 2 articles ». Elle montre un catalogue maigre.
- **Fiche produit** : l'encadré de livraison à bordure noire épaisse est l'élément le plus lourd de la page et rivalise avec le bouton d'achat. L'encart jaune « Mettez-y votre nom » ressemble à une alerte.
- **Pied de page** : quatre colonnes sur fond indigo, le pied de page par défaut.

## Parcours

- **Positionnement flou** : « Les objets de tous les jours » en titre, un catalogue qui va de l'épicerie à un casque à 350 000 Ar, alors que le vrai point fort est l'objet personnalisé.
- **Personnalisation cachée** derrière un onglet « Personnaliser ». Sur mobile, le champ de texte est sous l'aperçu : clavier ouvert, on ne voit plus ce qu'on écrit sur l'objet (`customizer-mobile.jpg`).
- **Bouton « Ajouter au panier » grisé** en mode personnalisation : on ne sait pas comment acheter l'article sans le personnaliser.
- **Supplément de personnalisation** (+5 000 Ar par face) noyé dans un paragraphe au lieu d'être à côté du prix.
- **« Aucun avis pour le moment »** occupe une section entière.
- **Rayons mal découpés** : t-shirts, porte-clés et sacs dans « Vannerie et textile ».

## Ce qui marche et qu'on garde

- Prix en ariary grands et lisibles, chiffres tabulaires.
- Date de livraison annoncée par zone sur la fiche : utile, à alléger visuellement.
- Personnalisation en direct, devant et arrière indépendants, aperçu plein écran.
- Socle technique : poids des pages, CLS à 0, trois langues, 320 px, accessibilité.
