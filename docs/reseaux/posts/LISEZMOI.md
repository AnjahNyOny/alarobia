# Fichiers de post

Un fichier JSON par post (ou par série : un carrousel et sa vidéo). Deux moteurs utilisent ce même fichier : `scripts/reseaux/fabriquer.mjs` (méthode Claude) et `scripts/reseaux/fabriquer-gemini.mjs` (méthode Gemini). Exemple complet : `presentation.json`.

```bash
nvm use                      # Node 22
# Méthode Claude (identité « harona » ; ni serveur ni base, mais Internet pour les écritures) :
node scripts/reseaux/fabriquer.mjs docs/reseaux/posts/<id>.json

# Méthode Gemini (sans serveur Next ; décor continu avant/arrière, sans sous-titres par défaut ; décors : bois-matin, fetes-raphia ou studio) :
node scripts/reseaux/fabriquer-gemini.mjs docs/reseaux/posts/<id>.json --decor bois-matin
```

Sorties (non suivies par git) dans `docs/reseaux/sorties/<id>/` (Claude) ou `docs/reseaux/sorties/<id>-gemini/` (Gemini) : `carrousel-1.png`…, `video.mp4`, `apercu.html` (Gemini), et deux planches à relire, `planche-carrousel.jpg` et `planche-video.jpg`.

La méthode Gemini dessine les objets avec le moteur du site (`src/lib/creations/`), par `scripts/reseaux/atelier.mjs` : mêmes photos, mêmes écritures, même zone imprimable que dans L'établi. Elle demande Internet (les écritures viennent de Google Fonts), pas de serveur ni de base. Les réglages `taille`, `x` et `y` gardent leur sens d'origine ; si un texte dépasse la zone imprimable actuelle de l'objet, il est ramené dedans.

## Champs

| Champ | Rôle |
| --- | --- |
| `id` | Nom du dossier de sortie, et du sous-dossier dans le Drive. |
| `produit` | *(Méthode Gemini)* Slug du produit montré (`tasse-en-gres-vato`). Ne parler que d'un produit **publié en ligne**. |
| `objet` | *(Méthode Claude)* Objet par défaut des `captures` : tasse, tshirt, tote, casquette, coussin, gourde, body, coque, portecles, magique… (`src/lib/creations/objets.ts`). |
| `decor` | *(Optionnel, méthode Gemini)* Décor lifestyle (`bois-matin`, `fetes-raphia` ou `studio`). |
| `captures` | Objets personnalisés, par nom. **Méthode Claude** : `objet`, `idee` (clé de `src/lib/creations/creations.ts` : taxi, letchi, joueur, equipe, royal, tiako, maki…), `nom`, `couleur` de l'objet en hexadécimal, `face` (devant, dos) ; ou `calques`, au format du moteur, à la place d'`idee`. **Forme d'origine, lue par les deux** : `texte`, `police` (enseigne, ronde, classique, manuscrite ; avec la méthode Gemini, `classique` donne l'écriture « Affiche » du site, qui a remplacé l'ancienne), `encre` (laterite, lagon, foret, indigo, charbon sur la tasse blanche), `taille`, `x`, `y` (0 à 100), `face` (front, back). |
| `images` | Autres images, par nom : chemin dans le dépôt, sous `public/`, `docs/reseaux/` ou `docs/marque/` (`public/products/mug.jpg`). |
| `prononciation` | Remplacements pour la voix seulement (`"alarobia-shop.netlify.app": "alarobia shop, point netlify, point app"`). Les montants en Ar sont lus en toutes lettres sans rien faire. |
| `carrousel` | Liste d'images 1080 × 1350, chacune avec un `modele`. |
| `video` | `voix` (siwis, jessica, pierre), `voixGemini` (optionnel, ex. Aoede), `debit` (1 par défaut, 1.1 plus lent), `sousTitres` (false pour les retirer), `scenes`. |

## Modèles

Ceux de la méthode Claude (`scripts/reseaux/navigateur.js`). `fond` : lilas, jaune, orange, bleu, rose, vert, ciel, noir, blanc. Changer d'aplat à chaque image. Le titre prend tout seul la plus grande taille possible : `\n` décide des lignes, deux courtes valent mieux qu'une longue. Exemples : `lancement-boutique.json`, `lancement-dessins.json`, `lancement-atelier.json`.

| Modèle | Champs | Emploi |
| --- | --- | --- |
| `titre` | `titre`, `texte`, puis `objets` (1 à 5 noms, dans le harona) et `mot` (sur sa face), ou `image` et `angle` | Ouverture, message fort |
| `produit` | `titre`, `image`, `angle`, `texte`, `prix` | Un seul objet, très grand |
| `grille` | `titre`, `images` (2 à 4), `legendes`, `etapes` ou `texte` | Variantes, mode d'emploi |
| `rangee` | `titre`, `images` (3 à 6), `texte` | Le même dessin, un nom chacun |
| `tableau` | `titre`, `lignes` (`[libellé, détail, valeur]`), `pied` | Tarifs, contenances |
| `fin` | `titre`, `texte`, `mot`, `objets`, `site` | Harona signé et adresse |
| `objet` | `legende`, `image` | Vidéo : l'objet avec une consigne |

Dans un carrousel, `pont` : `{ "image": "gourde", "y": 68, "largeur": 21, "angle": 11 }` pose un objet à cheval sur l'image et la suivante (`y` et `largeur` en %). Un par carrousel, et pas le même objet que sur l'image suivante.

Les posts d'avant le harona se refabriquent tels quels : leurs fonds et leurs étiquettes de prix sont traduits. La méthode Gemini garde ses propres modèles (`studio-gemini.js`) et leurs champs d'origine (`etiquette`, `y`, `taille`).

Une scène de vidéo ajoute :
- `voix` : le texte dit, qui sert aussi de sous-titre (une phrase par sous-titre ; pas de sous-titre quand la voix lit le titre ou la consigne) ;
- `duree` : durée minimale en secondes (la scène s'allonge si la voix est plus longue) ;
- `frappe` : `{ "idee": "taxi", "texte": "Miora" }` sur un `objet` (ou `texte`, `police`, `encre` : forme d'origine). Le prénom s'écrit lettre par lettre sur l'objet et dans un champ ;
- `suite` : liste de noms d'images qui défilent pendant la scène (écritures, couleurs).

## Règles

Celles de l'onglet Règles du Sheet : prix relevés sur le site le jour même, paiement en espèces à la livraison, aucun faux avis, aucun prénom de vrai client sans son accord. La personnalisation montrée est la 2D ; ne jamais écrire « 3D ».
