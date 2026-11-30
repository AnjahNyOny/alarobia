# Guide de génération des photos studio — Catalogue personnalisable Alarobia

Tout le code (les 18 nouveaux gabarits dans `customization.ts`, `layout.ts`, `mockup.ts`, les traductions `fr`/`en`/`mg`, les 21 fiches produits dans `prisma/catalog-custom.mjs` et le script de publication `prisma/sync-custom-products.mjs`) est prêt.

Il ne reste qu'à **générer les photos studio** avec le **même fond uni `#f0efea`** (`960×960` JPEG, éclairage studio doux, sans texte ni logo), puis à finaliser l'activation.

---

## 1. Liste exacte des images à générer (3 lots)

### Lot 1 — Priorité 1 (6 produits) — ✅ FAIT ET SYNCHRONISÉ (`maxLot: 1`)
| Statut | Produit | Fichier produit (`public/products/`) | Gabarits (`public/mockups/`) | Notes visuelles |
| :---: | :--- | :--- | :--- | :--- |
| ✅ | Gourde isotherme Forêt | `gourde.jpg` | `bottle-front.jpg`, `bottle-back.jpg` (miroir) | Gourde inox blanche mate 50 cl, bouchon inox brossé, debout de face |
| ✅ | Mug magique Alarobia | `mug-magique.jpg` | *(réutilise `mug`)* | Mug céramique noir mat 30 cl, anse à droite, même cadrage que `mug-front.jpg` |
| ✅ | Tote bag en coton Lamba | `totebag.jpg` | `totebag-front.jpg`, `totebag-back.jpg` (miroir) | Tote bag toile coton blanche, posé à plat (flat lay), anses en haut |
| ✅ | Sweat à capuche Rivotra | `hoodie.jpg` | `hoodie-front.jpg`, `hoodie-back.jpg` | Hoodie coton blanc pur, flat lay face (poche + cordon) et dos (capuche à plat) |
| ✅ | Polo en coton piqué Vohitra | `polo.jpg` | `polo-front.jpg`, `polo-back.jpg` | Polo piqué blanc pur, flat lay face (col 2 boutons) et dos |
| ✅ | Casquette en coton Masoandro | `cap.jpg` | `cap-front.jpg`, `cap-back.jpg` | Casquette baseball 6 panneaux blanche, face et dos (boucle réglage) |

### Lot 2 — Priorité 2 (8 produits) — ✅ FAIT ET CALIBRÉ (`maxLot: 3`)
| Statut | Produit | Fichier produit (`public/products/`) | Gabarits (`public/mockups/`) | Notes visuelles |
| :---: | :--- | :--- | :--- | :--- |
| ✅ | Coussin personnalisé Fialana | `cushion.jpg` | `cushion-front.jpg`, `cushion-back.jpg` (miroir) | Coussin carré blanc 40×40 cm bien gonflé, de face |
| ✅ | Tablier de cuisine Nahandro | `apron.jpg` | `apron-front.jpg`, `apron-back.jpg` (miroir) | Tablier coton blanc à poche centrale, flat lay |
| ✅ | Tapis de souris Birao | `mousepad.jpg` | `mousepad-front.jpg`, `mousepad-back.jpg` (miroir) | Tapis de souris rectangulaire blanc aux coins arrondis, vue de dessus |
| ✅ | Sac à cordons Dia | `drawstring.jpg` | `drawstring-front.jpg`, `drawstring-back.jpg` (miroir) | Sac pochon toile blanche avec cordons écrus, flat lay |
| ✅ | Sac à dos Transit | `sac-dos.jpg` | `backpack-front.jpg`, `backpack-back.jpg` | Sac à dos toile écru/blanc épuré, vue face et vue dos (bretelles) |
| ✅ | Coque de téléphone Finday | `phonecase.jpg` | `phonecase-front.jpg`, `phonecase-back.jpg` (miroir) | Coque smartphone blanche mate, vue dos centrée (découpe caméra sobre) |
| ✅ | T-shirt enfant Kely | `tshirt-enfant.jpg` | *(réutilise `tshirt`)* | T-shirt enfant blanc en coton, flat lay |
| ✅ | Body bébé Soa | `babybody.jpg` | `babybody-front.jpg`, `babybody-back.jpg` | Body bébé manches courtes coton blanc, flat lay face et dos |

### Lot 3 — Priorité 3 (7 produits) — ✅ FAIT ET CALIBRÉ (`maxLot: 3`)
| Statut | Produit | Fichier produit (`public/products/`) | Gabarits (`public/mockups/`) | Notes visuelles |
| :---: | :--- | :--- | :--- | :--- |
| ✅ | Carnet rigide Boky | `notebook.jpg` | `notebook-front.jpg`, `notebook-back.jpg` | Carnet A5 couverture rigide blanche mate avec élastique, face et dos |
| ✅ | Porte-clés gravé Fanalahidy | `keychain.jpg` | `keychain-front.jpg`, `keychain-back.jpg` (miroir) | Porte-clés rectangulaire bois clair + anneau métal, vue de dessus |
| ✅ | Bougie Veillée | `bougie.jpg` | `candle-front.jpg`, `candle-back.jpg` (miroir) | Bougie en pot verre épuré blanc/transparent, face étiquette vierge |
| ✅ | Plaque souvenir Fahatsiarovana | `frame.jpg` | `frame-front.jpg`, `frame-back.jpg` (miroir) | Plaque souvenir rectangulaire verticale blanche/bois clair posée droite |
| ✅ | Portefeuille Marius | `portefeuille.jpg` | `wallet-front.jpg`, `wallet-back.jpg` | Portefeuille compact cuir naturel clair fermé, vue face et dos |
| ✅ | Clé USB bois et cuir Tetika | `usb.jpg` | `usb-front.jpg`, `usb-back.jpg` (miroir) | Clé USB boîtier bois clair pivotant horizontal, vue de dessus |
| ✅ | Coffret duo deux mugs | `duo-mugs.jpg` | *(réutilise `mug`)* | Deux tasses blanches mates côte à côte avec leur boîte cadeau sobre |

---

## 2. Étapes d'activation dès que les images sont prêtes

1. **Normaliser chaque photo en `960×960` fond `#f0efea`** :
   ```bash
   python3 scripts/preparer-images-catalogue.py prep <source.png> public/mockups/<gabarit>-front.jpg
   cp public/mockups/<gabarit>-front.jpg public/products/<image>.jpg
   ```
2. **Calibrer les silhouettes** dans `src/lib/customizer/mockup.ts` avec :
   ```bash
   python3 scripts/preparer-images-catalogue.py contour public/mockups/<gabarit>-front.jpg
   ```
3. **Brancher les 21 produits dans `prisma/catalog.mjs`** :
   - Importer `applyCustomCatalog` depuis `./catalog-custom.mjs` et exporter `products = applyCustomCatalog(baseProducts)`.
   - Mettre à jour les comptes `28` / `27` dans `src/lib/__tests__/init-production.test.ts` (vers `products.length` et `products.length - 1`).
4. **Vérifier et publier en `ACTIVE`** :
   ```bash
   npm run lint && npx tsc --noEmit && npm test && npm run build
   npm run db:seed
   node --env-file=.env.secrets.local prisma/sync-custom-products.mjs --dry-run
   node --env-file=.env.secrets.local prisma/sync-custom-products.mjs
   ```
