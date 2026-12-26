# Maquettes validées (24 et 25/12/2026)

Validées par le propriétaire le 24/12/2026, puis complétées le 25 par quatre ajouts qu'il a acceptés. **Elles font référence pour l'allure de chaque page.** Quand le site s'en écarte, la raison est dans `PROGRESS.md` (« Écarts avec les maquettes », entrées du 25/12/2026) ou dans [decisions.md](../decisions.md) : une décision plus récente l'emporte sur l'image.

90 captures : `<Écran>.webp` à 1440 px de large, `<Écran>-tel.webp` à 390 px.

Version cliquable, visible depuis le compte Claude du propriétaire : https://claude.ai/artifact/SwCARMN6Ahnowz2J7HmTRM

## Boutique (`boutique/`)

| Écran | Page du site |
| --- | --- |
| `Accueil` | `/` |
| `Menu-tel` | menu du téléphone |
| `Boutique` | `/products` |
| `Produit-simple` | `/products/<slug>`, objet sans personnalisation |
| `Offrir` | `/gifts` |
| `Mercredi` | `/wednesday` |
| `Harona-panier` | `/cart` |
| `Commande` | `/checkout` |
| `Confirmation`, `Confirmation-especes` | `/order/<id>/thanks`, Mobile Money et paiement à la livraison |
| `Suivi-chercher`, `Suivi` | `/order`, `/order/<id>` |
| `Connexion` | `/login`, `/register` |
| `Compte` | `/account` |
| `Aide`, `Histoire`, `Legal` | `/help`, `/about`, `/legal` |
| `Introuvable` | page 404 |

## L'établi (`etabli/`), sur la fiche d'un objet personnalisable

| Écran | État montré |
| --- | --- |
| `Atelier` | vue d'ensemble de la page |
| `Etabli-vide` | au départ, rien sur l'objet |
| `Etabli-photo` | photo trop petite |
| `Etabli-texte` | texte trop long |
| `Etabli-dos`, `Etabli-sans-dos` | dos encore vide, objet sans dos |
| `Etabli-taille` | taille et quantité |
| `Etabli-groupe` | un groupe, un nom chacun (**pas construit** : un e-mail à la place) |
| `Etabli-relire` | relire avant de commander |
| `Etabli-brode` | prix d'une broderie |

## Administration (`admin/`)

| Écran | Page du site |
| --- | --- |
| `Admin` | `/admin` |
| `Admin-menu-tel` | menu du téléphone |
| `Admin-commandes` | `/admin/orders` |
| `Admin-commande`, `-paiement`, `-especes` | `/admin/orders/<id>` : à fabriquer, paiement à vérifier, paiement à la livraison |
| `Admin-fabriquer` | `/admin/make` |
| `Admin-clients`, `Admin-client` | `/admin/customers`, `/admin/customers/<id>` |
| `Admin-produits`, `Admin-produit` | `/admin/products`, `/admin/products/<id>` |
| `Admin-rayons` | `/admin/categories` |
| `Admin-avis` | `/admin/reviews` |
| `Admin-lettre`, `Admin-lettre-ecrire` | `/admin/newsletter` et l'écriture d'une lettre |
| `Admin-codes` | `/admin/promotions` |
| `Admin-livraison`, `Admin-reglages` | `/admin/shipping`, `/admin/settings` |

## À savoir en les lisant

- Noms, ventes, stocks, adresses, numéros, dates et surfaces en centimètres sont des **exemples**.
- La plante remplace ici les photos de chat et de chien des maquettes d'origine : leurs auteurs sont inconnus et le dépôt est public. Quelques textes parlent donc encore d'un chat ou d'un chien.
- Capture en page entière : une barre fixée au bas de l'écran du téléphone apparaît au milieu de l'image (`Commande-tel`, `Harona-panier-tel`). En vrai, elle reste en bas.

## Sources (`sources.zip`)

Pour lire une mesure, une couleur ou un texte exact. À ouvrir hors du dépôt, sinon ESLint et Tailwind liraient ces fichiers :

```bash
unzip -q docs/redesign/maquettes/sources.zip -d /tmp
```

- `c/project/<Écran>.dc.html` : chaque écran, styles écrits dans les balises.
- `pages*.py`, `socle.py`, `gen.py`, `accueils.py`, `admin.py` : ce qui les fabrique. `python3 pages.py` puis `python3 admin.py`, depuis `/tmp/maquettes-sources`.
- `etabli.js`, `atelier.js`, `crea.js` : comportement de L'établi et dessin des créations.

Les fichiers HTML ne s'affichent pas seuls dans un navigateur : il leur manque `support.js`, le moteur de l'outil Design de Claude, qui n'est pas à nous et n'est donc pas copié ici. Pour cliquer dans les maquettes, prendre le lien plus haut.
