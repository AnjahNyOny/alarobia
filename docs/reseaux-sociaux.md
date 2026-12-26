# Réseaux sociaux d'Alarobia

Suivi de la promotion de la boutique sur les réseaux, commencée le 28/11/2026. À lire avant de reprendre ce chantier. Les décisions datées sont aussi dans `PROGRESS.md`.

## Nouvelle identité (26/12/2026) : prête, à publier après la mise en ligne

Le propriétaire a jugé les visuels obsolètes. Tout est passé à l'identité du site refait (« le harona qu'on remplit ») :

- **Images de marque** refaites : 4 photos de profil, 2 couvertures pour 4 réseaux, 5 stories à la une (« Images de marque » ci-dessous).
- **Gabarits de posts** refaits (`navigateur.js`) : aplats, titres énormes, objets détourés peints par le moteur du site. Plus de serveur à lancer.
- **Trois posts de lancement** : `lancement-boutique` (carrousel de 6), `lancement-dessins` (carrousel de 5), `lancement-atelier` (vidéo de 15 s, voix siwis).

**Rien n'est publié ni déposé dans le Drive ou le Sheet.** Le site en ligne montre encore l'ancienne boutique : ces images promettraient ce qu'il ne fait pas. Dans l'ordre :

- [ ] Propriétaire : dire ce qu'il pense des rendus (page de relecture, privée : https://claude.ai/artifact/7VCzPGy2LhHDwr4t1g3SGV), choisir la photo de profil (proposée : `profil-orange`).
- [ ] Mise en ligne de la refonte (`main`, avec son accord).
- [ ] Claude : vérifier que chaque objet et chaque couleur montrés sont en vente, et les tarifs de livraison ; dater les posts, ajouter leurs lignes au Sheet (« Rédigé »), déposer les images.
- [ ] Propriétaire : changer photo de profil, couvertures et stories à la une sur les comptes, et les bios (elles parlent encore d'« objets du quotidien » et de la seule tasse ; propositions dans « Fiche des comptes »).
- [ ] Désépingler les posts de présentation P-007 à P-009, à l'ancienne identité, quand `lancement-boutique` est publié.

## État au 28/11/2026 (fin de session du soir)

Fait :
- [x] Images de marque fabriquées et validées (voir « Images de marque »).
- [x] Sheet « Planning Alarobia » (onglets Publications et Règles) ; listes déroulantes et couleurs des statuts vérifiées ; connecteur Google Sheets branché dans Claude Code.
- [x] Page Facebook « Alarobia Shop » et Instagram professionnel `@alarobia.shop`. Muse a reçu sa consigne permanente et a créé sa tâche quotidienne de 8 h.
- [x] **Publiés en direct le 28/11** par Muse, à la demande du propriétaire : P-001 et P-002 (ouverture), P-007 et P-008 (carrousel de présentation), P-009 (Reel). Liens dans le Sheet. La programmation de P-001 au 30/11 a été annulée.
- [x] Gabarits de posts en code, voix off Piper et sous-titres (« Fabriquer un post »). **Voix retenue : `siwis`** (décision du 28/11).

- [x] Site : la personnalisation est en **2D** en ligne, et le T-shirt Essentiel blanc et le Short en coton Tsara sont publiés et personnalisables. Les tailles `S`, `M`, `L`, `XL` du t-shirt et du short avec stock suivi par taille sont prêtes sur `preview` (tâches 7.18 et 7.19) — ne pas promouvoir les vêtements tant que les tailles ne sont pas en production (`main`). L'onglet Règles du Sheet ne cite encore que la tasse.

Constaté :
- Meta **refuse la programmation sur Instagram** pour ce compte (403). Muse publie Instagram en direct, avec l'approbation du propriétaire sur sa carte, à l'heure voulue. Facebook se programme normalement.
- Muse ne sait ni épingler un post ni ajouter une musique : c'est au propriétaire, dans les applis.

## À faire à la prochaine session

Propriétaire :
- [ ] Publier **P-010** sur TikTok, à la main (`video-presentation.mp4`, texte de la ligne, musique choisie dans TikTok). Ou attendre la version avec voix (`docs/reseaux/sorties/presentation/video.mp4`, 25 s).
- [ ] Épingler P-007 en haut de la Page Facebook, P-008 et P-009 en haut du profil Instagram.
- [ ] Confirmer le lien Instagram ↔ Page dans Meta Business Suite (cause possible du refus 403).
- [ ] Vérifier que la bio Instagram ne parle plus de Mobile Money (Muse proposait de la corriger).
- [ ] Faire créer par Muse la session hebdomadaire (proposé : dimanche 10 h, Madagascar). Pour Instagram, elle ne peut que publier en direct : prévoir de lui dire « publie maintenant » à 18 h les jours de post, ou programmer depuis l'appli Instagram.
- [ ] Régler WhatsApp Business (textes dans « Présentation » ci-dessous) et créer le TikTok s'il ne l'est pas.
- [ ] Facultatif : installer « Google Drive pour ordinateur » pour que le script copie les fichiers dans le Drive tout seul.

Claude :
- [ ] Lire l'état du Sheet (statuts, notes de Muse, chiffres des posts publiés).
- [x] **Semaine du 07/12 préparée** (28/11, skill `post-reseaux`) : P-011 à P-017 au Sheet en « Rédigé », colonne Image vide. Fichiers `docs/reseaux/posts/s0712-mots.json` (carrousel Neny, Dada, Bebe, Dadabe), `s0912-placer.json` (vidéo 24,6 s : taille, position, face), `s1212-ecritures.json` (image : quelle écriture pour Hery ?). Revue : https://claude.ai/artifact/8UQdkpSkL8ic9fieprhVhA
- [x] Visuels de la semaine du 07/12 déposés par Claude dans le Drive (sous-dossiers `s0712-mots`, `s0912-placer`, `s1212-ecritures`) et liens mis dans la colonne Image (lignes 13 à 19), le 28/11 après accord du propriétaire. « en 3D » retiré du texte de P-003 et P-004 (statut « Validé » gardé, accord du propriétaire).
- [ ] Propriétaire : passer P-011 à P-017 en « Validé » dans le Sheet (Muse ne programme que ce statut).
- [ ] **Sound design / bruitages (vidéos morphing)** : travailler un vrai habillage sonore dédié (whooshes, clics, transitions) dans une session dédiée — pour l'instant, exporter les vidéos morphing sans bruitages (`--sans-sfx`, voix off seule).

En attente d'une décision du propriétaire :
- [x] **2D en ligne** le 28/11 (avec le t-shirt et le short, publiés et personnalisables). P-003 et P-004 (« en 3D ») deviennent faux : à repasser en « À corriger ». P-011 à P-015 parlent de la position et de la face, qui n'existent qu'en 2D.
- [ ] Publicité payante : après une à deux semaines de posts et le lien Instagram ↔ Page confirmé.
- [ ] Mentions légales du site encore « à compléter » (Meta peut les demander).

## Présentation (décidée le 28/11/2026)

Une présentation par réseau, en plus de P-001 à P-006 laissés tels quels. Elle montre la personnalisation **2D** (choix du propriétaire : la 3D l'a déçu), sans jamais écrire « 3D ». Les tasses sont de vraies captures de la 2D locale ; le texte ne promet rien que la version en ligne (encore en 3D le 28/11) ne fasse.

- Fichiers de la première version (ceux du Drive) : `docs/marque/presentation/carrousel-1.png` à `-5.png` et `video-presentation.mp4` (18,5 s, sans voix). Leur description est maintenant `docs/reseaux/posts/presentation.json` (voir « Fabriquer un post ») ; la version refaite a une voix off et dure 25 s.
- Sheet : P-007 (Facebook, carrousel), P-008 (Instagram, carrousel), P-009 (Instagram, Reel), P-010 (TikTok), le 29/11 à 18:00, « Rédigé ». Fichiers déposés à la racine du dossier Drive et liens mis dans la colonne Image le 28/11 (dans l'ordre du carrousel, un lien par ligne).
- À épingler : P-007 sur la Page ; P-008 et P-009 sur le profil Instagram.
- WhatsApp Business (réglé à la main par le propriétaire) :
  - Catalogue : « Tasse en grès Vato, à votre prénom », 12 000 Ar, image `carrousel-2.png`, description « Impression du prénom ou de votre image : 3 000 Ar. Personnalisez-la sur alarobia-shop.netlify.app », lien de la fiche.
  - Message d'accueil : « Bonjour, ici Alarobia. Pour commander, passez par alarobia-shop.netlify.app : vous payez en espèces à la livraison. Posez-nous ici vos questions, nous répondons du lundi au samedi. »
  - Réponse rapide `/livraison` : les quatre tarifs et « Offerte dès 150 000 Ar d'achat. Pas de livraison le dimanche. »
  - Réponse rapide `/commander` : « Ouvrez la page de la tasse, écrivez le prénom, choisissez l'écriture et la couleur, puis ajoutez au panier. Le livreur vous appelle avant de passer et vous payez en espèces. »
  - Statut : `carrousel-1.png`, puis `carrousel-2.png`.
- Publicité payante : plus tard (une à deux semaines de posts d'abord, lien Instagram–Page confirmé). Le Reel en pub « Envoyer un message WhatsApp », Antananarivo, budget fixé par le propriétaire.

## Fabriquer un post (décidé le 28/11/2026)

Méthode complète dans le skill `.claude/skills/post-reseaux/SKILL.md` (« prépare la semaine »). Deux moteurs coexistent sur le même format `docs/reseaux/posts/<id>.json` (format dans `docs/reseaux/posts/LISEZMOI.md`), et **l'assistant demande toujours avant chaque rendu quelle méthode utiliser** :

- **Méthode Claude** (`node scripts/reseaux/fabriquer.mjs docs/reseaux/posts/<id>.json`) : peint les objets avec le moteur du site, sans serveur, et compose le carrousel dans l'identité harona (`scripts/reseaux/navigateur.js`), la vidéo à images fixes et la voix off Piper (`docs/reseaux/sorties/<id>/`).
- **Méthode Gemini** (`node scripts/reseaux/fabriquer-gemini.mjs docs/reseaux/posts/<id>.json`) : dessine avec le moteur du site (`scripts/reseaux/atelier.mjs`), hors-serveur (tasse, t-shirt, short), garde le décor photo lifestyle calibré (`bois-matin`, `fetes-raphia`, avant et arrière) en continu du début à la fin (ou `--decor studio`), compose le carrousel (`scripts/reseaux/studio-gemini.js`), génère une vidéo fluide à 30 i/s sans sous-titres par défaut (`--sous-titres` pour les activer) et un aperçu interactif `apercu.html` avec zones sûres (`docs/reseaux/sorties/<id>-gemini/`). Voix off via Gemini TTS si `GEMINI_API_KEY` est configuré, sinon repli automatique sur Piper local (prononciation corrigée pour « ariary »).

L'artefact Design sert à chercher une nouvelle direction visuelle ; une fois choisie, elle devient un modèle de `navigateur.js` ou `studio-gemini.js`.

- Voix : Piper (`uv tool install piper-tts`), en français, voix dans `~/.local/share/piper-voices` (fichiers `.onnx` et `.onnx.json` sur huggingface.co/rhasspy/piper-voices). Utilisables pour une boutique : `siwis` (femme, CC-BY 4.0, base SIWIS de l'université d'Édimbourg), `jessica` et `pierre` (UPMC, CC-BY-SA 4.0). Écartée : `tom` (AGPL). Échantillons dans `docs/reseaux/sorties/voix/`.
- Musique : pas dans la vidéo ; elle s'ajoute dans l'appli Instagram ou TikTok, sous la voix.
- Drive : avec `--drive`, le script copie les fichiers dans « Alarobia – Réseaux sociaux/<id> » si l'appli Google Drive pour ordinateur tourne (absente du Mac le 28/11). Jamais avant d'avoir montré le rendu au propriétaire. Sinon, glisser le dossier à la main. Claude met ensuite les liens dans la colonne Image avec le connecteur Drive.
- Instagram : Muse a fini par publier P-008 et P-009, après un premier refus de programmation (403).

## Le circuit

| Étape | Qui | Quoi |
| --- | --- | --- |
| Rédiger | Claude, à la demande (« prépare la semaine ») | Lignes du Sheet au statut « Rédigé » : date, heure, réseau, format, sujet, texte, lien de l'image, lien du site |
| Relire | Propriétaire | « Validé », ou « À corriger » avec ses corrections, ou « Refusé ». Lui seul met « Validé ». |
| Programmer | Muse, une session par semaine | Programme chez Meta les lignes « Validé », le propriétaire approuve ses cartes, la ligne passe en « Programmé » |
| Suivre | Muse, chaque jour à 8 h (Madagascar) | Lien du post, « Publié », chiffres à 7 jours, compte rendu au propriétaire |
| TikTok | Propriétaire, à la main | Muse prépare seulement le texte |

Statuts : Rédigé → Validé → Programmé → Publié, ou À corriger, ou Refusé.

Rythme : lundi, mercredi et samedi à 18:00, heure de Madagascar (UTC+3), sur Facebook et Instagram. Le mercredi est le rendez-vous fixe, puisque Alarobia veut dire mercredi. Français seulement pour l'instant.

n8n a été écarté : Muse publie lui-même.

## Fichiers

- Sheet : [Planning Alarobia](https://docs.google.com/spreadsheets/d/1WS2f7XVP0Fjv2xbiRQL-xZRXFr6yCYHR9aJaRLjP8Ew/edit) (id `1WS2f7XVP0Fjv2xbiRQL-xZRXFr6yCYHR9aJaRLjP8Ew`).
- Dossier : [Alarobia – Réseaux sociaux](https://drive.google.com/drive/folders/1tS3iDhg38ScmVbKePpTHshzdGgldG6-O) (id `1tS3iDhg38ScmVbKePpTHshzdGgldG6-O`), sur le Drive personnel du propriétaire, partagé en éditeur avec `alarobia.shop@gmail.com`. Le propriétaire a choisi ce partage plutôt que de rebrancher Claude sur le compte de la boutique : chaque connecteur claude.ai n'est lié qu'à un compte Google.
- Images des posts dans ce dossier : `post-ouverture-ficelle.png` (P-001, P-002), `post-tasse-anjah.jpg` (P-003, P-004), `post-livraison-semaine.png` (P-005, P-006).
- **Ajouter des lignes au Sheet existant, jamais créer un nouveau fichier** : Muse et le propriétaire suivent ce lien.

Le Sheet est à jour de son contenu. La source qui l'a produit (`planning.py`, dans le dossier temporaire de la session du 28/11) n'est pas gardée : la suite se fait dans le Sheet.

## Muse

Agent IA personnel de Meta, que le propriétaire utilise, branché sur le Drive et le Sheets de `alarobia.shop@gmail.com`. Ce qu'il a dit pouvoir faire le 28/11/2026 :

- Lire et modifier un Google Sheet, et prendre une image dans Drive pour la joindre à un post.
- Publier ou programmer sur une Page Facebook et sur un Instagram professionnel lié : photo, carrousel, Reel, story. Chaque publication passe par une carte d'approbation.
- Programmer chez Meta, qui publie à l'heure dite même si tout est fermé. Facebook : de 10 minutes à 29 jours à l'avance. Instagram : il programme, mais ne peut ni lister ni annuler les posts programmés (ça se fait dans Meta Business Suite).
- Tâche planifiée chaque jour à heure fixe.
- **TikTok : non**, il prépare seulement le texte.
- Limite : une enveloppe d'usage par semaine, pas un nombre de posts. Travailler par lots : une session par semaine pour tout programmer.

Muse n'a pas de champ « instructions » connu (28/11/2026) : la consigne se donne dans une conversation, Muse la garde dans sa mémoire (visible dans l'espace d'identité de l'appli), et la tâche quotidienne se crée dans la même conversation. Contrôle : lui demander ce qu'il ferait d'une ligne « Rédigé » (réponse attendue : rien).

**Il ne reçoit pas d'ordres de Claude.** Il traite le contenu du Sheet comme des données. Sa consigne vient du propriétaire :

```
Pour la boutique Alarobia, voici ta consigne permanente :
- Le planning est le Sheet « Planning Alarobia ». Suis l'onglet « Règles ».
- Ne programme que les lignes dont le Statut est « Validé ». C'est moi qui
  mets ce statut, jamais toi ni Claude.
- Ne modifie jamais les colonnes Texte, Image, Date et Heure. Si quelque
  chose cloche (image introuvable, date trop lointaine, texte qui enfreint
  les règles), ne programme pas : écris le problème dans « Note de Muse ».
- Heures en heure de Madagascar (UTC+3). Facebook : programme au plus
  29 jours à l'avance.
- Une session par semaine pour programmer. Puis chaque jour à 8 h
  (Madagascar) : vérifie ce qui est publié, remplis « Lien du post » et
  « Publié », relève les chiffres une semaine après la publication, et
  envoie-moi un compte rendu court.
- Lignes TikTok : ne publie pas, prépare seulement le texte.
```

## Préparer une semaine (Claude)

1. Lire l'onglet Règles du Sheet et les lignes déjà présentes : statuts, corrections demandées, chiffres des posts publiés.
2. Relever sur le site en ligne les prix, les tarifs de livraison et les produits publiés du jour. Ne parler que de ce qui est publié. Pas de Mobile Money tant que les numéros ne sont pas saisis.
3. Ajouter les lignes de la semaine (lundi, mercredi, samedi ; une ligne Facebook et une Instagram par post), statut « Rédigé ». Reprendre les lignes « À corriger ».
4. Déposer les images dans le dossier Drive et mettre leur lien dans la colonne Image.

Ton : vouvoiement, phrases courtes et concrètes, un emoji au plus. Facebook : lien du site à la fin, pas de hashtags. Instagram : « Le lien de la boutique est dans la bio. », trois à cinq hashtags.

## Images de marque

Refaites le 26/12/2026 avec le logo du harona. `node scripts/marque-reseaux.mjs` les fabrique toutes en quelques secondes dans `docs/marque/reseaux/` ; un mot en argument n'en refait qu'une partie. Les anciennes (étiquette « Ar », latérite et indigo) sont dans l'historique git.

- **Photo de profil** : `profil-orange`, proposée en principal (le panier lilas et jaune s'y détache le mieux en petit). `profil-lilas`, `profil-jaune` (« Ce mercredi ») et `profil-blanc` en réserve.
- **Couvertures**, pour Facebook, X, YouTube et LinkedIn : `harona` (« Remplissez votre harona. », le panier plein) et `etal` (les objets rangés d'un bord à l'autre). Les zones cachées par la photo de profil sont évitées.
- **Stories à la une** : personnaliser (T-shirt), nouveautés (letchis), livraison (taxi-be), paiement (harona « Ar »), questions (maki).

## Fiche des comptes

Valeurs communes à tous les réseaux :

| Champ | Valeur |
| --- | --- |
| Nom | Alarobia |
| Identifiant | `alarobia.shop` (`alarobia_shop` sur X, qui refuse le point) |
| E-mail | `alarobia.shop@gmail.com` |
| Site | `https://alarobia-shop.netlify.app` |
| Adresse | Pas d'adresse physique, zone desservie : Madagascar |
| Horaires | Du lundi au samedi |
| Catégorie | Boutique en ligne / Shopping et vente au détail |

Bios :
- **Facebook** (101 caractères) : « Objets du quotidien livrés partout à Madagascar. Tasse personnalisée à votre prénom. »
- **Instagram** (130 caractères) : « Objets du quotidien livrés partout à Madagascar. / Tasse à votre prénom, personnalisée en ligne. / Paiement en espèces à la livraison. »
- **TikTok** (80 caractères) : « Objets du quotidien livrés partout à Madagascar. Tasse à votre prénom. »
- **WhatsApp Business** : « Objets du quotidien livrés partout à Madagascar, du lundi au samedi. Commandez sur alarobia-shop.netlify.app, payez en espèces à la livraison. Le livreur vous appelle avant de passer. »
- **À propos de la Page Facebook** : le premier paragraphe de la page « Qui sommes-nous » du site (Alarobia veut dire mercredi…).

Propositions pour après la mise en ligne de la refonte, à valider par le propriétaire :
- **Facebook** : « Votre prénom, votre photo ou votre phrase, sur l'objet de votre choix. Livré partout à Madagascar. »
- **Instagram** : « Votre prénom sur un T-shirt, une tasse, un sac… / Vous le voyez avant de commander. / Livré partout à Madagascar. »
- **TikTok** : « Votre prénom, votre photo, votre phrase. Livré partout à Madagascar. »

Instagram doit être un compte professionnel de type Entreprise, lié à la Page Facebook : sans ce lien, Muse ne peut pas publier. Sur chaque compte, activer la double authentification. Ne jamais mettre de mot de passe dans le Sheet.
