---
name: post-reseaux
description: Préparer des posts Facebook, Instagram et TikTok pour Alarobia, du sujet jusqu'aux lignes du Sheet « Planning Alarobia ». À charger quand le propriétaire demande « prépare la semaine », un post, un carrousel, un Reel ou une vidéo pour les réseaux, ou de refaire un visuel.
---

# Préparer des posts pour les réseaux d'Alarobia

Un post se décrit dans un fichier JSON. Deux moteurs lisent ce même fichier : la **méthode Claude** (`scripts/reseaux/fabriquer.mjs`) et la **méthode Gemini** (`scripts/reseaux/fabriquer-gemini.mjs`, sans serveur local, avec décors lifestyle `docs/reseaux/decors/` et vidéo 30 i/s). Les deux produisent le carrousel (1080 × 1350), la vidéo verticale (1080 × 1920, voix off et sous-titres) et des planches de contrôle. L'assistant rédige, le propriétaire valide dans le Sheet, Muse (l'agent de Meta) programme. L'assistant ne publie jamais lui-même.

Références à lire, dans cet ordre :
- `docs/reseaux-sociaux.md` : état du chantier, « À faire à la prochaine session », circuit, comptes ;
- `docs/reseaux/posts/LISEZMOI.md` : champs du JSON et modèles de page ;
- un post déjà fait comme exemple : `docs/reseaux/posts/presentation.json` (carrousel + vidéo), `s0712-mots.json` (carrousel), `s0912-placer.json` (vidéo), `s1212-ecritures.json` (image seule).

## 1. Lire avant d'écrire

1. Sheet « Planning Alarobia » (id `1WS2f7XVP0Fjv2xbiRQL-xZRXFr6yCYHR9aJaRLjP8Ew`), connecteur Google Sheets :
   - onglet `Règles` : ce qu'on peut dire, ton, formats. Elles priment sur ce fichier ;
   - onglet `Publications` : dernier numéro `P-0xx`, lignes « À corriger » (colonne K) à reprendre d'abord, sujets déjà traités (ne pas les répéter), chiffres des posts publiés (ce qui a marché).
2. Site en ligne, le jour même. Prix, tarifs de livraison et produits publiés :
   ```bash
   curl -s https://alarobia-shop.netlify.app/fr/products/<slug> | perl -CS -pe 's/[\x{202F}\x{A0}]/ /g; s/<[^>]*>/ /g' | grep -oE "[0-9]{1,3}( [0-9]{3})* Ar" | sort | uniq -c
   curl -s https://alarobia-shop.netlify.app/fr/help | perl -CS -pe 's/[\x{202F}\x{A0}]/ /g; s/<[^>]*>/ /g' | grep -oE "[0-9] à [0-9] jours ouvrés +[0-9 ]+ Ar"
   ```
   Ne parler que des produits publiés. Ce que le site fait en ligne fait foi : une fonction de la copie locale qui n'est pas encore en ligne ne se montre pas.

## 2. Choisir les sujets

Rythme : lundi, mercredi, samedi à 18:00 (Madagascar). Le mercredi est le rendez-vous fixe (« C'est mercredi, le jour d'Alarobia »). Pour une semaine : trois sujets différents, au moins une vidéo, des formats variés (carrousel, Reel, image seule).

Pistes qui collent à la marque : un usage concret (cadeau, mot de la maison en malgache : Neny, Dada, Bebe), une fonction de la personnalisation (écritures, couleurs, taille, position, face), une question qui appelle un commentaire, la livraison et le paiement. Pas de superlatifs ni d'urgence inventée, pas de faux avis, pas de prénom de vrai client. Ne jamais écrire « 3D » : la personnalisation est en 2D.

## 3. Écrire le fichier du post

`docs/reseaux/posts/<id>.json`, avec `id` = `sJJMM-<sujet>` (date du post). Un fichier par post ; le carrousel et la vidéo d'un même sujet peuvent partager le fichier.

- `captures` : un objet personnalisé par nom, `{ "objet": "tote", "idee": "letchi", "nom": "Soa" }`. Les idées sont celles du site (`src/lib/creations/creations.ts`). Tous les champs et modèles : `docs/reseaux/posts/LISEZMOI.md`. Exemples à suivre : `lancement-boutique.json`, `lancement-dessins.json`, `lancement-atelier.json`.
- Composition : un aplat franc par image, un titre de deux lignes courtes, un objet en très grand, presque pas de texte. Changer d'aplat à chaque image, varier les objets, montrer d'autres prénoms que Miora.
- Pièges :
  - n'employer qu'un objet, une couleur et une idée **en ligne ce jour-là** : les idées du 26/12/2026 n'y sont qu'après la mise en ligne de la refonte ;
  - `grille` : si le texte désigne les objets, mettre des `legendes` ;
  - `etapes` numérote : seulement pour une vraie suite d'actions ;
  - une image seule = un `carrousel` d'une seule page ;
  - dans `voix`, les montants « 12 000 Ar » sont lus en toutes lettres tout seuls ; une adresse web va dans `prononciation`.
- Vidéo : 20 à 25 s. Une phrase de `voix` par idée, `duree` minimale par scène. Scène `frappe` pour un prénom tapé lettre par lettre, `suite` pour faire défiler des captures.

## 4. Fabriquer

**Toujours demander au propriétaire avant de lancer le rendu s'il souhaite utiliser la méthode Claude (`fabriquer.mjs`) ou la méthode Gemini (`fabriquer-gemini.mjs`).**

### Option A — Méthode Claude (`fabriquer.mjs`)

```bash
export PATH=~/.nvm/versions/node/v22.16.0/bin:$PATH
node scripts/reseaux/fabriquer.mjs docs/reseaux/posts/<id>.json
```

- Les objets sont peints par le moteur du site : ni serveur ni base, mais Internet (écritures de Google Fonts). Un carrousel prend moins de dix secondes.
- Prérequis : ffmpeg, Piper (`uv tool install piper-tts`) et la voix `siwis` dans `~/.local/share/piper-voices`.
- Ne pas lancer pendant un `npm run test:e2e` ou une mesure de temps (machine à 8 Go).
- Sorties dans `docs/reseaux/sorties/<id>/` (non suivi par git) : `carrousel-N.png`, `video.mp4`, `planche-carrousel.jpg`, `planche-video.jpg`.
- `--drive` copie les fichiers dans le Drive (appli Google Drive sur le Mac) : seulement une fois le rendu montré au propriétaire.

### Option B — Méthode Gemini (`fabriquer-gemini.mjs`)

```bash
export PATH=~/.nvm/versions/node/v22.16.0/bin:$PATH
node scripts/reseaux/fabriquer-gemini.mjs docs/reseaux/posts/<id>.json --decor bois-matin
```

- Rendu produit direct hors-serveur par le moteur du site (`scripts/reseaux/atelier.mjs`) (aucun `npm run dev` ni base locale requis), auto-cadré pour tasse, t-shirt et short.
- Décors lifestyle continus de la première à la dernière image (face avant et arrière comprises) : `bois-matin`, `fetes-raphia`, ou `studio` (fond studio neutre).
- Vidéo fluide à 30 i/s sans sous-titres par défaut (`--sous-titres` pour les afficher), voix off Gemini TTS (si `GEMINI_API_KEY` est défini) avec repli automatique sur Piper local corrigé pour « ariary » (`--voix-locale` pour forcer Piper).
- Sorties dans `docs/reseaux/sorties/<id>-gemini/` (non suivi par git) : `carrousel-N.png`, `video.mp4`, `planche-carrousel.jpg`, `planche-video.jpg`, `apercu.html` (zones sûres Reels/TikTok).

## 5. Relire, puis montrer

1. Ouvrir chaque planche avec Read et la critiquer : texte coupé ou trop près d'un bord, objet qui couvre un texte, contraste, prénom illisible, sous-titre qui couvre le sujet, faute de frappe. Corriger le JSON et refabriquer tant que ce n'est pas propre.
2. Montrer le rendu au propriétaire : une page de revue (Artifact) avec les images du carrousel, les planches et le texte de chaque ligne. Pour une vidéo, donner aussi le chemin complet de `video.mp4`.

## 6. Sheet et Drive

- Ajouter les lignes à la suite dans `Publications` (jamais un nouveau fichier) : N°, Date (`AAAA-MM-JJ`), Heure `18:00`, Réseau, Format (Photo, Carrousel, Reel, Vidéo), Sujet, Texte, Image, Lien vers le site, Statut `Rédigé`. Une ligne par réseau : Facebook et Instagram pour chaque post, plus TikTok pour une vidéo.
- Texte :
  - vouvoiement, phrases courtes, un emoji au plus ;
  - Facebook : lien du site en dernière ligne, pas de hashtags ;
  - Instagram : « Le lien de la boutique est dans la bio. », puis 3 à 5 hashtags ;
  - TikTok : texte court, adresse du site en clair, hashtags.
- Images : Claude les dépose lui-même avec le connecteur Google Drive, une fois le rendu montré au propriétaire. Un sous-dossier `<id>` dans « Alarobia – Réseaux sociaux » (id `1tS3iDhg38ScmVbKePpTHshzdGgldG6-O`), créé par `create_file` (`contentMimeType` `application/vnd.google-apps.folder`), puis un `create_file` par fichier avec `disableConversionToGoogleType: true` et `base64Content` en référence de fichier `sha256:<empreinte>:<chemin absolu>` (empreinte par `shasum -a 256`). Comparer la taille renvoyée (`fileSize`) à celle du fichier. Mettre ensuite les liens `https://drive.google.com/file/d/<id>/view` dans la colonne Image : un lien par ligne pour un carrousel, dans l'ordre ; la vidéo sert aux lignes Reel et TikTok.
- Ne jamais mettre « Validé » : seul le propriétaire le fait. Ne pas toucher aux colonnes de Muse (L à S).

## 7. Clore

Mettre à jour la section « État » et « À faire à la prochaine session » de `docs/reseaux-sociaux.md`, puis committer les fichiers JSON et le suivi (les sorties ne sont pas suivies par git). Signaler au propriétaire toute ligne déjà « Validé » que les faits du jour rendent fausse : il la repasse lui-même en « À corriger ».
