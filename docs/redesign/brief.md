# Brief créatif — redesign d'Alarobia (09/12/2026)

Tâche 8.1 de `PLAN.md`. Ce brief fixe ce que la nouvelle identité doit accomplir ; il ne dit pas encore à quoi elle ressemble (tâche 8.4). Une fois validé par le propriétaire, il sert de référence à chaque décision de design, et toute proposition se juge contre lui.

## Décidé par le propriétaire (09/12/2026)

- **Positionnement** : spécialiste de l'objet personnalisé ; le reste du catalogue vient en complément.
- **Ambition** : moderne et attirant, minimaliste mais original, oser. Le site actuel « fait design de 2012 ».
- **On garde** le nom Alarobia (« mercredi ») et l'idée du marché.
- **Images** générées par Nano Banana 3 dans Google Flow (gratuit) : le propriétaire les génère, Claude écrit les consignes (prompts).
- **Périmètre** : la boutique. Le back-office n'est pas redessiné.

## Positionnement proposé

Sur les marchés de l'île, à côté des étals, il y a toujours quelqu'un qui grave, brode, imprime ou peint un nom pendant qu'on attend. **Alarobia est cet étal, en ligne** : on choisit l'objet, on y met son prénom, sa photo ou sa phrase, on le voit tel qu'il sera avant de payer, et il arrive chez soi.

Le marché reste l'idée de la marque, mais il change de rôle : ce n'était qu'un décor (une frise de jours), il devient la promesse, le savoir-faire de l'étal qui fait sur mesure.

**Promesse en une phrase** (à travailler en 8.2) : *Votre nom sur l'objet, vu avant de payer, livré chez vous.*

## Pour qui

| Qui | Ce qu'il vient chercher | Ce qui le fait acheter |
| --- | --- | --- |
| **Celui qui offre** (18-35 ans, Antananarivo et grandes villes, Android modeste, données mobiles comptées) | Un cadeau qui ne ressemble à aucun autre : anniversaire, Saint-Valentin, fête des mères, Noël, mariage | Voir le résultat tout de suite, connaître le prix total et le jour de livraison, payer par Mobile Money |
| **Celui qui se fait plaisir** | Sa tasse, son t-shirt, sa coque avec son prénom ou sa photo | Rapidité : écrire, voir, commander en moins de deux minutes |
| **Le groupe** (équipe, association, famille pour un événement) | Le même objet en plusieurs exemplaires | Plus tard : tarifs par quantité. Le design doit le permettre, sans le construire maintenant |

**Cible secondaire, la diaspora** (décidé le 09/12/2026) : un Malgache de France ou d'ailleurs qui commande pour un proche sur l'île. Les cibles à Madagascar passent d'abord ; le design laisse la place, plus tard, à un parcours « offrir à quelqu'un sur l'île » (adresse du destinataire, message), sans le construire maintenant.

## Principes de design

1. **L'objet personnalisé est le héros.** Dès le premier écran de l'accueil, sur un téléphone de 390 px, on peut écrire et voir le résultat sur l'objet. Tout le reste vient après.
2. **Minimal, pas neutre.** Peu d'éléments, beaucoup d'air, et une seule audace par page : une couleur franche, une typographie dessinée, un geste. Ce qui n'aide ni à choisir ni à acheter disparaît.
3. **Madagascar dans les images, pas dans les ornements.** La vie, la lumière et les matières de l'île passent par les photos générées (mains, marché, maisons, fêtes). L'interface reste nette, sans motif décoratif.
4. **Le prix ne surprend jamais.** Le prix de l'objet, le supplément de personnalisation et le total se lisent ensemble et bougent en direct.
5. **Téléphone et connexion lente d'abord.** Chaque image, police ou animation se justifie en octets. Le design part de 320 px, l'ordinateur vient ensuite.

## Garde-fous

- Les clichés du design générique listés dans `CLAUDE.md` (règles de design) et dans le skill `frontend-design`.
- **Les clichés de Madagascar** : baobabs, lémuriens, motifs de lamba en papier peint, vert-rouge-blanc du drapeau, « île vanille ». On ne les emploie que s'ils servent un produit précis.
- **Les clichés de l'impression à la demande** : tasse blanche sur fond gris, typographie « fun » arrondie, confettis.

## Ce qu'on garde, ce qu'on jette

| On garde | On jette |
| --- | --- |
| Le nom, l'idée du marché, la semaine en malgache comme matière de marque (pas forcément comme frise) | Palette indigo, latérite, raphia |
| Prix en ariary grands, chiffres tabulaires | Logo étiquette « Ar » |
| Date de livraison par zone | Archivo étroite pour tous les titres (la police est rediscutée en 8.4) |
| Personnalisation en direct, devant et arrière, plein écran | Photos de maquettes sur fond beige |
| Trois langues, 320 px, AA, CLS à 0, poids des pages | Bandeau jaune, badge « Nouveau » partout, compteurs d'articles par rayon |

## Critères de réussite

Vérifiables avant la mise en ligne (tâche 8.10) :

- **Test des 5 secondes** : 3 à 5 personnes voient l'accueil sur téléphone pendant 5 secondes, puis disent ce qu'on y vend. Au moins 4 sur 5 répondent « des objets personnalisés » ou l'équivalent. Le propriétaire fait passer le test par WhatsApp.
- **Accueil à 390 px** : un champ de saisie et l'objet qui l'affiche, visibles sans défiler.
- **Fiche produit à 390 px** : le texte tapé reste visible sur l'objet pendant la saisie, clavier ouvert.
- **Zone d'achat** : prix, supplément et total lisibles sans défiler, à côté du bouton.
- **Mesures** : poids de l'accueil et du catalogue au plus égal à celui d'avant le redesign (`scripts/poids-pages.mjs`), CLS à 0, contrastes AA mesurés, aucun débordement à 320 px dans les trois langues.

## Réponses du propriétaire (09/12/2026)

1. **Diaspora** : cible, mais secondaire ; Madagascar d'abord.
2. **Ton** : « vous » principalement ; le « tu » reste possible selon la situation (fixé en 8.2).
3. **Images** : générées gratuitement par le propriétaire dans Google Flow avec Nano Banana 3 ; Claude fournit les consignes. Pas d'appel d'API, pas de budget.
4. **Référence** : « Velour », un concept vu sur Dribbble : minimaliste mais avec du style, **pas des cases carrées dans tout le site**. Lien exact ou capture à fournir (plusieurs projets portent ce nom). On en retient des qualités, on ne le copie pas.

Conséquence pour la mise en page : rompre la grille de cartes identiques. Tailles d'images variées, objets détourés qui sortent de leur cadre, vides assumés, rythme de page plutôt qu'une succession de blocs carrés.
