# Fichiers de post

Un fichier JSON par post (ou par série : un carrousel et sa vidéo). `scripts/reseaux/fabriquer.mjs` en tire les images et la vidéo. Exemple complet : `presentation.json`.

```bash
nvm use                      # Node 22
npm run dev -- -p 3001       # seulement s'il faut de nouvelles captures
node scripts/reseaux/fabriquer.mjs docs/reseaux/posts/<id>.json
```

Sorties dans `docs/reseaux/sorties/<id>/` (non suivi par git) : `carrousel-1.png`…, `video.mp4`, et deux planches à relire, `planche-carrousel.jpg` et `planche-video.jpg`. Les captures déjà prises sont gardées et reprises tant que leurs réglages ne changent pas.

## Champs

| Champ | Rôle |
| --- | --- |
| `id` | Nom du dossier de sortie, et du sous-dossier dans le Drive. |
| `produit` | Slug de la fiche à photographier pour les captures (`tasse-en-gres-vato`). Ne parler que d'un produit **publié en ligne**. |
| `captures` | Vues de la personnalisation, par nom : `texte`, `police` (enseigne, ronde, classique, manuscrite), `encre` (laterite, lagon, foret, indigo, charbon sur la tasse blanche), `taille`, `x`, `y` (0 à 100), `face` (front, back). |
| `images` | Autres images, par nom : chemin dans le dépôt (`public/products/mug.jpg`). |
| `prononciation` | Remplacements pour la voix seulement (`"alarobia-shop.netlify.app": "alarobia shop, point netlify, point app"`). Les montants en Ar sont lus en toutes lettres sans rien faire. |
| `carrousel` | Liste d'images 1080 × 1350, chacune avec un `modele`. |
| `video` | `voix` (siwis, jessica, pierre), `debit` (1 par défaut, 1.1 plus lent), `sousTitres` (false pour les retirer), `scenes`. |

## Modèles

Tous acceptent `etiquette` : `{ "texte": "12 000 Ar", "couleur": "laterite", "x": 700, "chute": 120, "angle": 9, "taille": 112 }`. `"texte": "logo"` pend l'étiquette Ar. Couleurs : indigo, laterite, raphia, blanc. Dans les textes, `\n` force un retour à la ligne.

| Modèle | Champs | Carrousel | Vidéo |
| --- | --- | --- | --- |
| `titre` | `fond`, `titre`, `texte`, `pied`, `taille`, `y` | Ouverture, message fort | Ouverture, livraison |
| `produit` | `image`, `titre`, `texte` | Photo du produit et prix | Prix sur la photo |
| `grille` | `fond`, `titre`, `images` (4), `etapes` ou `texte` | Variantes, mode d'emploi | — |
| `tableau` | `fond`, `titre`, `lignes` (`[libellé, détail, valeur]`), `pied` | Tarifs, contenances | — |
| `fin` | `fond`, `titre`, `texte`, `site` | Logo et adresse | Logo et adresse |
| `objet` | `image`, `legende` | — | L'objet avec une consigne |

Une scène de vidéo ajoute :
- `voix` : le texte dit, qui sert aussi de sous-titre (une phrase par sous-titre) ;
- `duree` : durée minimale en secondes (la scène s'allonge si la voix est plus longue) ;
- `frappe` : `{ "texte": "Anjah", "police": …, "encre": … }` sur un `objet`. Le prénom s'écrit lettre par lettre dans l'image et dans un champ, et les captures sont prises toutes seules ;
- `suite` : liste de noms d'images qui défilent pendant la scène (écritures, couleurs).

## Règles

Celles de l'onglet Règles du Sheet : prix relevés sur le site le jour même, paiement en espèces à la livraison, aucun faux avis, aucun prénom de vrai client sans son accord. La personnalisation montrée est la 2D ; ne jamais écrire « 3D ».
