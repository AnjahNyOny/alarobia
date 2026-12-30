# Reprendre le travail

Résumé de la refonte au 26/12/2026 : ce qui est fait, ce qui reste, comment continuer sur sa machine. Le détail est dans [PROGRESS.md](PROGRESS.md) ; si les deux se contredisent, `PROGRESS.md` l'emporte.

## Où on en est

**Le nouveau site est en ligne depuis le 30/12/2026** (`preview` fusionnée dans `main`), avec 27 produits en vente.

- Version de test : https://preview--alarobia-shop.netlify.app/fr
- Site en ligne : https://alarobia.4rk.app (depuis le 30/12/2026 ; https://alarobia-shop.netlify.app y redirige)
- Ancien site, gardé en archive : https://ancien--alarobia-shop.netlify.app/fr (branche `ancien`, sa propre base Neon `ancien`, copie du 30/12/2026 ; ne pas y fusionner)

## Ce qu'on a fait

| Quand | Quoi |
| --- | --- |
| 13 au 28/11 | Première boutique : trois langues, ariary, Mobile Money, administration, e-mails, mise en ligne sur Netlify. |
| 09/12 | Refonte décidée (phase 8) : Alarobia devient spécialiste de l'objet personnalisé. Brief et ton de la marque. |
| 22 au 24/12 | Audit, logo du harona, direction « le harona qu'on remplit », maquettes de toutes les pages, validées puis inspectées. |
| 25/12 | Construction, en huit pull requests fusionnées dans `preview` : |
| | bases communes et accueil ([1](https://github.com/AnjahNyOny/alarobia/pull/1)), réglages des produits ([3](https://github.com/AnjahNyOny/alarobia/pull/3)), compte et aide ([4](https://github.com/AnjahNyOny/alarobia/pull/4)), catalogue ([5](https://github.com/AnjahNyOny/alarobia/pull/5)), mot de passe oublié ([6](https://github.com/AnjahNyOny/alarobia/pull/6)) |
| | panier, commande, suivi et cadeau ([7](https://github.com/AnjahNyOny/alarobia/pull/7)), L'établi ([8](https://github.com/AnjahNyOny/alarobia/pull/8)), administration ([9](https://github.com/AnjahNyOny/alarobia/pull/9)) |

## Ce qui reste à faire

**Avec Claude**

1. **8.9, photos des produits.** Consignes réécrites pour le harona (`docs/redesign/images/consignes.md`) : au propriétaire de générer les images, Claude les relit et les place.
2. **8.10, recette.** Critères du brief un par un, suite complète des tests, mesure en 3G (`scripts/mesure-telephone.mjs`), Safari et vrai téléphone, encore jamais essayés.
3. **Réseaux sociaux** : nouvelle identité et trois posts de lancement prêts, à publier après la mise en ligne (`docs/reseaux-sociaux.md`).
4. ~~Mise en ligne~~ : faite le 30/12/2026. Les suivantes, seulement avec l'accord du propriétaire (15 crédits).

Possible plus tard : la liste de noms pour une commande de groupe (un e-mail la remplace), l'e-mail de la lettre encore à l'ancienne allure, une fiche personnalisable plus légère.

**Par le propriétaire, sur le vrai site**

- [ ] Couleurs : le site montre des gourdes, sacs, coques, coussins et casquettes de couleur, vendus presque tous en blanc seulement. Les fournir, ou tout montrer en blanc ?
- [ ] Numéro MVola et nom du compte, dans Réglages. Sans eux, l'option cadeau reste cachée.
- [ ] Surface imprimable de chaque taille, sur chaque fiche produit. Sans elle, la broderie n'apparaît pas.
- [ ] Stock par couleur, sur les mêmes fiches.
- [ ] Mentions légales : nom ou raison sociale, adresse, immatriculation, responsable de la publication.
- [ ] Relecture des nouveaux textes malgaches (listes « Malgache à relire » de `PROGRESS.md`, 25/12/2026).
- [ ] Essai sur son téléphone, surtout L'établi et une commande complète.
- [ ] Essai d'un vrai e-mail de mot de passe oublié sur la version de test.
- [ ] Test des 5 secondes du brief, avec 3 à 5 personnes.

La version de test et le site en ligne ont chacun leur base : **ce qui est saisi dans l'une n'arrive pas dans l'autre**. Les réglages et les fiches produit se saisissent sur le vrai site.

## Continuer sur sa machine

```bash
cd chemin/vers/alarobia
git status            # enregistrer ses propres changements avant de continuer
git fetch origin
git switch preview
git pull
nvm use
npm install
npm run db:push       # met la base locale au nouveau schéma
npm run db:seed       # facultatif : EFFACE la base locale, puis recharge les exemples
npm run dev -- -p 3001
```

Première installation (PostgreSQL, `.env`) : section « Démarrer » de [README.md](README.md). Le fichier `.env` ne doit contenir que l'adresse de la base **locale**.

Puis lancer `claude` dans ce dossier et coller :

```
Lis REPRENDRE.md, puis PROGRESS.md et docs/redesign/decisions.md. On continue la phase 8 à partir de preview, une branche par tâche. Ne fusionne et n'envoie rien dans main sans mon accord. Dis-moi où on en est et ce que tu proposes de faire en premier.
```

À la fin de chaque tâche, envoyer la branche sur GitHub et tenir `PROGRESS.md` à jour : c'est ce qui permet de reprendre ailleurs. Ne pas faire la même tâche à deux endroits à la fois.

## Où trouver quoi

| Besoin | Fichier |
| --- | --- |
| Image d'une page à respecter | [docs/redesign/maquettes](docs/redesign/maquettes/LISEZMOI.md) |
| Choix du propriétaire | [docs/redesign/decisions.md](docs/redesign/decisions.md) |
| Logo | [docs/redesign/logo/harona](docs/redesign/logo/harona/LISEZMOI.md) |
| Cibles, promesse, ton | [brief.md](docs/redesign/brief.md), [marque.md](docs/redesign/marque.md) |
| Plan et suivi détaillés | [PLAN.md](PLAN.md), [PROGRESS.md](PROGRESS.md) |
| Règles de code et pièges | [CLAUDE.md](CLAUDE.md) |
