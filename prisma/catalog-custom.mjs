// Catalogue complet des 21 produits personnalisables (Priorités 1, 2 et 3) pour Alarobia.
//
// Ce fichier sert de source unique de vérité pour :
// - les 4 produits existants du catalogue enrichis avec personnalisation et nouvelles photos studio
//   (`upgradedCustomProducts`) ;
// - les 17 nouveaux produits personnalisables (`newCustomProducts`), classés par lot (1, 2, 3).
//
// Règles vérifiées par `demo-catalog.test.ts` :
// - prix et suppléments en ariary entiers, arrondis à la centaine, supplément < prix ;
// - traductions `en` (nom, accroche, description, caractéristiques au même nombre de lignes que le fr)
//   et `mg` (nom, accroche, description — à relire par le propriétaire) ;
// - variantes : au moins 2 libellés uniques, somme des stocks === `stock` du produit ;
// - chaque image correspond à `public/products/<image>.jpg` (fond studio uniforme #f0efea).

/** Mises à jour des 4 produits déjà présents dans `prisma/catalog.mjs` pour activer la personnalisation. */
export const upgradedCustomProducts = {
  "Gourde isotherme Forêt": {
    lot: 1,
    featured: true,
    images: ["gourde"],
    custom: { template: "bottle", colors: ["blanc", "rose", "jaune", "lilas", "vanille"], textMax: 20, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
  },
  "Sac à dos Transit": {
    lot: 2,
    featured: true,
    images: ["sac-dos"],
    custom: { template: "backpack", colors: ["blanc"], textMax: 20, image: true, surchargeAr: 6_000, imageSurchargeAr: 2_500 },
  },
  "Bougie Veillée": {
    lot: 3,
    featured: true,
    images: ["bougie"],
    custom: { template: "candle", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 3_000, imageSurchargeAr: 1_500 },
  },
  "Portefeuille Marius": {
    lot: 3,
    featured: true,
    images: ["portefeuille"],
    custom: { template: "wallet", colors: ["vanille"], textMax: 16, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
  },
};

/** Les 17 nouveaux produits personnalisables (Lots 1, 2 et 3). */
export const newCustomProducts = [
  // ── Lot 1 : Priorité 1 — Best-sellers immédiats ──────────────────────────
  {
    lot: 1,
    category: "cuisine",
    name: "Mug magique Alarobia",
    tagline: "Noir mat à froid, révèle votre visuel à chaud",
    priceAr: 24_000,
    stock: 70,
    featured: true,
    images: ["mug-magique"],
    custom: { template: "mug", colors: ["charbon"], textMax: 20, image: true, surchargeAr: 3_000, imageSurchargeAr: 1_500 },
    description: "Un mug en céramique thermo-réactive : noir mat au repos, il fait apparaître votre photo ou votre message dès que l'on verse une boisson chaude.",
    details: "Céramique thermo-réactive, 30 cl\nRévèle le motif dès 50 °C\nLavage à la main recommandé",
    en: {
      name: "Alarobia magic mug",
      tagline: "Matt black when cold, reveals your design when hot",
      description: "A heat-sensitive ceramic mug: matt black at rest, it reveals your photo or message as soon as you pour a hot drink.",
      details: "Heat-sensitive ceramic, 30 cl\nReveals print above 50 °C\nHand wash recommended",
    },
    mg: {
      name: "Kaopy mahagaga Alarobia",
      tagline: "Mainty rehefa mangatsiaka, mampiseho sary rehefa mafana",
      description: "Kaopy seramika miova loko : mainty tsotra rehefa mangatsiaka, ary mampiseho ny sarinao na hafatrao vao asiana zava-pisotro mafana.",
    },
  },
  {
    lot: 1,
    category: "vannerie-textile",
    name: "Tote bag en coton Lamba",
    tagline: "Toile épaisse 280 g/m², anses longues",
    priceAr: 18_000,
    stock: 110,
    featured: true,
    images: ["totebag"],
    custom: { template: "totebag", colors: ["blanc", "vert"], textMax: 24, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un cabas en toile de coton épaisse, pratique pour les courses, les cours ou le bureau. Sa grande face lisse met en valeur un prénom, un logo ou une photo.",
    details: "100 % coton canvas, 280 g/m²\n38 × 42 cm, anses 65 cm\nLavage à 30 °C sur l'envers",
    en: {
      name: "Lamba cotton tote bag",
      tagline: "Heavy 280 g/m² canvas, long handles",
      description: "A sturdy cotton canvas tote bag for errands, classes or the office. Its wide smooth panel showcases a name, logo or photo.",
      details: "100% cotton canvas, 280 g/m²\n38 × 42 cm, 65 cm handles\nWash at 30 °C inside out",
    },
    mg: {
      name: "Kitapo lamba landihazo Lamba",
      tagline: "Lamba matevina 280 g/m², tahony lava",
      description: "Kitapo landihazo matevina, mety tsara ho an'ny fiantsenana, ny fianarana na ny birao. Malalaka ny toerana hanoratana anarana na hametrahana sary.",
    },
  },
  {
    lot: 1,
    category: "vannerie-textile",
    name: "Sweat à capuche Rivotra",
    tagline: "Molleton épais 320 g/m², poche kangourou",
    priceAr: 68_000,
    stock: 80,
    featured: true,
    images: ["hoodie"],
    variants: [
      { label: "S", stock: 15 },
      { label: "M", stock: 25 },
      { label: "L", stock: 25 },
      { label: "XL", stock: 15 },
    ],
    custom: { template: "hoodie", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 6_000, imageSurchargeAr: 2_500 },
    description: "Un sweat à capuche chaud et doux en molleton gratté, taillé pour les matins frais des Hautes Terres. Personnalisable sur la poitrine et dans le dos.",
    details: "80 % coton, 20 % polyester, 320 g/m²\nCapuche doublée avec cordon et poche avant\nLavage à 30 °C sur l'envers",
    en: {
      name: "Rivotra pullover hoodie",
      tagline: "Heavy 320 g/m² fleece, kangaroo pocket",
      description: "A warm, soft brushed-fleece hoodie built for cool Highlands mornings. Customisable on both the chest and back.",
      details: "80% cotton, 20% polyester, 320 g/m²\nLined hood with drawstring and front pocket\nWash at 30 °C inside out",
    },
    mg: {
      name: "Sweat misy satroka Rivotra",
      tagline: "Lamba mafana matevina 320 g/m², misy paosy eo anoloana",
      description: "Sweat mafana sy malefaka natao ho an'ny maraina mangatsiaka eto afovoan-tany. Azo asiana soratra na sary eo anoloana sy ao an-damosina.",
    },
  },
  {
    lot: 1,
    category: "vannerie-textile",
    name: "Polo en coton piqué Vohitra",
    tagline: "Maille piquée 210 g/m², col deux boutons",
    priceAr: 42_000,
    stock: 80,
    featured: true,
    images: ["polo"],
    variants: [
      { label: "S", stock: 15 },
      { label: "M", stock: 25 },
      { label: "L", stock: 25 },
      { label: "XL", stock: 15 },
    ],
    custom: { template: "polo", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 5_000, imageSurchargeAr: 2_500 },
    description: "Un polo en coton piqué respirant à la tenue soignée, pensé autant pour le quotidien que pour les équipes, associations et événements familiaux.",
    details: "100 % coton piqué, 210 g/m²\nCol côtelé et patte à deux boutons\nLavage à 30 °C sur l'envers",
    en: {
      name: "Vohitra piqué cotton polo",
      tagline: "210 g/m² piqué knit, two-button collar",
      description: "A breathable piqué cotton polo with a neat drape, suited for everyday wear as well as teams, clubs and family events.",
      details: "100% piqué cotton, 210 g/m²\nRibbed collar and two-button placket\nWash at 30 °C inside out",
    },
    mg: {
      name: "Polo landihazo Vohitra",
      tagline: "Lamba manify mamela rivotra 210 g/m², bokotra roa",
      description: "Polo landihazo tsara bika sy mahazo aina, mety tsara anaovana isan'andro na ho an'ny fikambanana, ekipa ary fianakaviana.",
    },
  },
  {
    lot: 1,
    category: "vannerie-textile",
    name: "Casquette en coton Masoandro",
    tagline: "Six panneaux, visière courbée, taille réglable",
    priceAr: 24_000,
    stock: 90,
    featured: true,
    images: ["cap"],
    custom: { template: "cap", colors: ["blanc", "jaune", "rose"], textMax: 16, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Une casquette classique en coton brossé avec visière courbée et boucle de réglage à l'arrière. Légère et solide pour accompagner toutes les sorties au soleil.",
    details: "100 % coton brossé, 6 panneaux\nTaille unique réglable par boucle métal\nNettoyage doux à la main",
    en: {
      name: "Masoandro cotton cap",
      tagline: "Six panels, curved peak, adjustable fit",
      description: "A classic brushed-cotton baseball cap with a curved peak and adjustable back strap. Light and sturdy for sunny days out.",
      details: "100% brushed cotton, 6 panels\nOne size with metal buckle strap\nGentle hand wash",
    },
    mg: {
      name: "Satroka Masoandro",
      tagline: "Landihazo malefaka, azo ahitsy ny habeny",
      description: "Satroka landihazo maivana sy matanjaka, misy fehiny azo ahitsy ao aoriana. Mety tsara hiarovana amin'ny masoandro sy hanoratana anarana.",
    },
  },

  // ── Lot 2 : Priorité 2 — Cadeaux & Maison ────────────────────────────────
  {
    lot: 2,
    category: "maison",
    name: "Coussin personnalisé Fialana",
    tagline: "Housse douce déhoussable, garnissage inclus",
    priceAr: 32_000,
    stock: 50,
    featured: true,
    images: ["cushion"],
    variants: [
      { label: "40 × 40 cm", stock: 30 },
      { label: "Cœur", stock: 20 },
    ],
    custom: { template: "cushion", colors: ["blanc", "jaune"], weaving: true, textMax: 28, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un coussin moelleux livré avec son garnissage et sa housse zippée lavable. Un cadeau apprécié pour les couples, les anniversaires ou la décoration du salon.",
    details: "Housse microfibre douce, fermeture zippée\nGarnissage ouate inclus\nHousse lavable en machine à 30 °C",
    en: {
      name: "Fialana custom cushion",
      tagline: "Soft removable cover, filling included",
      description: "A plush cushion supplied with its inner pad and zipped washable cover. A favourite gift for couples, birthdays or living-room decor.",
      details: "Soft microfibre cover with hidden zip\nInner cushion pad included\nCover machine-washable at 30 °C",
    },
    mg: {
      name: "Ondana misy sary Fialana",
      tagline: "Fonony malefaka azo esorina, miaraka amin'ny atiny",
      description: "Ondana malefaka miaraka amin'ny atiny sy fonony misy zipo azo sasana. Fanomezana tiana tokoa ho an'ny mpifankatia, fitsingerenan'ny andro nahaterahana na haingon-trano.",
    },
  },
  {
    lot: 2,
    category: "cuisine",
    name: "Tablier de cuisine Nahandro",
    tagline: "Toile coton épaisse, poche centrale, liens longs",
    priceAr: 30_000,
    stock: 60,
    featured: false,
    images: ["apron"],
    custom: { template: "apron", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un tablier couvrant en toile de coton robuste, doté d'une large poche devant et de liens faciles à nouer. Idéal pour cuisiner à la maison, offrir ou équiper un atelier.",
    details: "100 % coton sergé, 240 g/m²\nPoche ventrale double compartiment\nLavage à 40 °C",
    en: {
      name: "Nahandro kitchen apron",
      tagline: "Heavy cotton twill, front pocket, long ties",
      description: "A full-coverage apron in sturdy cotton twill with a wide front pocket and long waist ties. Great for home cooks, gifts or small kitchens.",
      details: "100% cotton twill, 240 g/m²\nDouble-compartment front pocket\nWash at 40 °C",
    },
    mg: {
      name: "Tablier lakozia Nahandro",
      tagline: "Lamba landihazo matevina, misy paosy eo anoloana",
      description: "Tablier landihazo matanjaka sy manarona tsara, misy paosy lehibe sy tady lava. Mety tsara ho an'ny mpahandro ao an-trano na ho fanomezana.",
    },
  },
  {
    lot: 2,
    category: "electronique",
    name: "Tapis de souris Birao",
    tagline: "Surface tissu lisse, base antidérapante",
    priceAr: 18_000,
    stock: 100,
    featured: false,
    images: ["mousepad"],
    custom: { template: "mousepad", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 3_000, imageSurchargeAr: 1_500 },
    description: "Un tapis de souris souple à glisse fluide et base en caoutchouc qui ne bouge pas sur le bureau. Personnalisable avec une photo, un motif ou le nom de votre espace de travail.",
    details: "Surface textile micro-tissée, base caoutchouc 3 mm\nDimensions 24 × 20 cm\nCompatible souris optiques et laser",
    en: {
      name: "Birao mouse pad",
      tagline: "Smooth cloth surface, non-slip rubber base",
      description: "A flexible mouse pad with smooth glide and a rubber base that stays put on your desk. Personalise it with a photo, artwork or workspace name.",
      details: "Micro-woven cloth top, 3 mm rubber base\nSize 24 × 20 cm\nWorks with optical and laser mice",
    },
    mg: {
      name: "Tapis de souris Birao",
      tagline: "Lamba malama tsara, tsy mikisaka eo ambony latabatra",
      description: "Tapis de souris malefaka tsy mikisaka eo ambony latabatra. Azo asiana sary, teny na famantarana tiana ho an'ny fianarana na ny birao.",
    },
  },
  {
    lot: 2,
    category: "vannerie-textile",
    name: "Sac à cordons Dia",
    tagline: "Toile légère, cordons coulissants, 12 litres",
    priceAr: 18_000,
    stock: 95,
    featured: false,
    images: ["drawstring"],
    custom: { template: "drawstring", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un sac pochon léger qui se ferme d'un geste grâce à ses cordons épais. Pratique pour le sport, les affaires d'école ou les sorties légères.",
    details: "Toile coton-polyester résistante\n34 × 44 cm, contenance 12 L\nCoins renforcés avec œillets métal",
    en: {
      name: "Dia drawstring bag",
      tagline: "Light canvas, drawcord closure, 12 litres",
      description: "A lightweight gym sack that closes in one pull with thick woven cords. Handy for sports, school gear or light day trips.",
      details: "Durable cotton-poly canvas\n34 × 44 cm, 12 L capacity\nReinforced corners with metal eyelets",
    },
    mg: {
      name: "Kitapo misy tady Dia",
      tagline: "Lamba maivana, mora hidiana, 12 litatra",
      description: "Kitapo maivana mihidy amin'ny tady matevina. Mety tsara hitondrana fitaovana fanatanjahantena, fianarana na fitsangatsanganana.",
    },
  },
  {
    lot: 2,
    category: "electronique",
    name: "Coque de téléphone Finday",
    tagline: "Bords souples antichoc, dos personnalisable",
    priceAr: 25_000,
    stock: 130,
    featured: true,
    images: ["phonecase"],
    variants: [
      { label: "iPhone 13 / 14", stock: 20 },
      { label: "iPhone 15 / 16", stock: 20 },
      { label: "Samsung A15 / A25", stock: 25 },
      { label: "Redmi Note 13", stock: 25 },
      { label: "Tecno Spark", stock: 20 },
      { label: "Infinix Hot", stock: 20 },
    ],
    custom: { template: "phonecase", colors: ["blanc", "indigo"], textMax: 20, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Une coque protectrice aux rebords souples et au dos rigide mat prêt à recevoir votre photo, vos initiales ou votre illustration. Disponible pour les téléphones les plus répandus à Madagascar.",
    details: "Contours TPU antichoc, dos rigide imprimable\nDécoupes précises caméra et boutons\nNettoyage au chiffon doux",
    en: {
      name: "Finday phone case",
      tagline: "Shock-absorbing sides, printable back",
      description: "A protective case with flexible edges and a smooth matt back ready for your photo, initials or artwork. Available for popular phone models in Madagascar.",
      details: "Shock-absorbing TPU edges, rigid printable back\nPrecise camera and button cutouts\nWipe clean with a soft cloth",
    },
    mg: {
      name: "Fono finday Finday",
      tagline: "Miaro amin'ny fianjerana, azo asiana sary ao aoriana",
      description: "Fono finday matanjaka manana sisiny malefaka sy lamosina azo asiana sary, anarana na sary tianao. Misy ho an'ny finday be mpampiasa eto Madagasikara.",
    },
  },
  {
    lot: 2,
    category: "vannerie-textile",
    name: "T-shirt enfant Kely",
    tagline: "Coton doux 180 g/m², coupe confortable",
    priceAr: 20_000,
    stock: 70,
    featured: false,
    images: ["tshirt-enfant"],
    variants: [
      { label: "2-4 ans", stock: 15 },
      { label: "4-6 ans", stock: 20 },
      { label: "6-8 ans", stock: 20 },
      { label: "8-10 ans", stock: 15 },
    ],
    custom: { template: "kidstshirt", colors: ["blanc"], textMax: 20, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un t-shirt en coton doux pensé pour les enfants, résistant aux jeux et aux lavages répétés. Parfait pour un prénom, un anniversaire ou des tenues de famille assorties.",
    details: "100 % coton peigné, 180 g/m²\nCol rond souple sans étiquette irritante\nLavage à 30 °C sur l'envers",
    en: {
      name: "Kely kids T-shirt",
      tagline: "Soft 180 g/m² cotton, easy everyday fit",
      description: "A soft cotton T-shirt made for kids, tough enough for playtime and frequent washes. Great for a name, a birthday or matching family outfits.",
      details: "100% combed cotton, 180 g/m²\nSoft crew neck with tear-away label\nWash at 30 °C inside out",
    },
    mg: {
      name: "T-shirt ankizy Kely",
      tagline: "Landihazo malefaka 180 g/m², mahazo aina",
      description: "T-shirt landihazo malefaka ho an'ny ankizy, mahatanty lalao sy fanasana matetika. Mety tsara asiana anarana na anaovana mitovy amin'ny fianakaviana.",
    },
  },
  {
    lot: 2,
    category: "vannerie-textile",
    name: "Body bébé Soa",
    tagline: "Coton peigné doux, pressions entrejambe",
    priceAr: 22_000,
    stock: 70,
    featured: true,
    images: ["babybody"],
    variants: [
      { label: "3 mois", stock: 15 },
      { label: "6 mois", stock: 20 },
      { label: "12 mois", stock: 20 },
      { label: "18 mois", stock: 15 },
    ],
    custom: { template: "babybody", colors: ["blanc"], textMax: 20, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un body à manches courtes en coton très doux, facile à enfiler grâce à son encolure américaine et ses trois pressions sans nickel. Un cadeau tendre pour une naissance ou un baptême.",
    details: "100 % coton peigné, 200 g/m²\nEncolure américaine et 3 pressions sans nickel\nLavage à 30 °C sur l'envers",
    en: {
      name: "Soa baby bodysuit",
      tagline: "Soft combed cotton, snap bottom",
      description: "A short-sleeve bodysuit in very soft cotton, easy to put on with envelope shoulders and three nickel-free snaps. A sweet gift for a newborn or christening.",
      details: "100% combed cotton, 200 g/m²\nEnvelope neckline and 3 nickel-free snaps\nWash at 30 °C inside out",
    },
    mg: {
      name: "Body zaza Soa",
      tagline: "Landihazo malefaka tsara, mora ampidirina",
      description: "Body landihazo malefaka tsara ho an'ny zazakely, mora ampidirina ary azo asiana anarana na hafatra mamy ho fanomezana fahaterahana na batisa.",
    },
  },

  // ── Lot 3 : Priorité 3 — Petits cadeaux, Bureau & Gravure ────────────────
  {
    lot: 3,
    category: "maison",
    name: "Carnet rigide Boky",
    tagline: "Couverture rigide, 160 pages lignées",
    priceAr: 28_000,
    stock: 60,
    featured: true,
    images: ["notebook"],
    variants: [
      { label: "A5", stock: 35 },
      { label: "A6", stock: 25 },
    ],
    custom: { template: "notebook", colors: ["blanc"], textMax: 24, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un carnet à couverture rigide mate, ruban marque-page et élastique de fermeture. Personnalisable avec un prénom, une citation ou le logo d'une entreprise.",
    details: "Couverture rigide mate, 160 pages 90 g/m²\nPapier ivoire ligné, élastique et signet\nOuverture à plat",
    en: {
      name: "Boky hardcover notebook",
      tagline: "Hard cover, 160 lined pages",
      description: "A matt hardcover notebook with a ribbon bookmark and elastic closure. Personalise the cover with a name, quote or company logo.",
      details: "Matt hard cover, 160 pages (90 g/m²)\nLined ivory paper, elastic strap and ribbon\nLays flat when open",
    },
    mg: {
      name: "Kahie fonony mafy Boky",
      tagline: "Fonony mafy, pejy 160 misy tsipika",
      description: "Kahie tsara bika manana fonony mafy sy lasitika fanakatonana. Azo asiana anarana, teny faneva na famantarana orinasa.",
    },
  },
  {
    lot: 3,
    category: "vannerie-textile",
    name: "Porte-clés gravé Fanalahidy",
    tagline: "Anneau métal solide, gravure ou photo",
    priceAr: 12_000,
    stock: 100,
    featured: false,
    images: ["keychain"],
    variants: [
      { label: "Bois", stock: 40 },
      { label: "Cuir", stock: 30 },
      { label: "Acrylique", stock: 30 },
    ],
    custom: { template: "keychain", colors: ["vanille"], textMax: 16, image: true, surchargeAr: 2_500, imageSurchargeAr: 1_500 },
    description: "Un petit porte-clés soigné qui garde près de vous un prénom, une date importante ou une miniature photo. Facile à glisser en complément d'un cadeau.",
    details: "Médaillon 5 × 3 cm, anneau acier\nFinition bois naturel, cuir ou acrylique\nPersonnalisable recto et verso",
    en: {
      name: "Fanalahidy custom keychain",
      tagline: "Sturdy metal ring, engraved or printed",
      description: "A neat pocket keychain that keeps a name, special date or mini photo close at hand. Easy to add alongside another gift.",
      details: "5 × 3 cm fob, steel keyring\nNatural wood, leather or acrylic finish\nCustomisable front and back",
    },
    mg: {
      name: "Fihazonan-lakile Fanalahidy",
      tagline: "Peratra vy mafy, azo asiana anarana na sary",
      description: "Fihazonan-lakile kely tsara tarehy azo asiana anarana, daty manan-danja na sary kely. Mety tsara hanampiana fanomezana.",
    },
  },
  {
    lot: 3,
    category: "maison",
    name: "Plaque souvenir Fahatsiarovana",
    tagline: "Format 15 × 20 cm, chevalet de table inclus",
    priceAr: 38_000,
    stock: 50,
    featured: false,
    images: ["frame"],
    variants: [
      { label: "Bois gravé", stock: 20 },
      { label: "Ardoise", stock: 15 },
      { label: "Acrylique", stock: 15 },
    ],
    custom: { template: "frame", colors: ["blanc"], textMax: 32, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Une plaque décorative à poser sur un bureau ou une étagère pour marquer un mariage, une remise de diplôme ou un souvenir de famille.",
    details: "Format 15 × 20 cm, épaisseur 8 mm\nSupport de table fourni\nFinition bois, ardoise ou acrylique",
    en: {
      name: "Fahatsiarovana keepsake plaque",
      tagline: "15 × 20 cm format, tabletop stand included",
      description: "A decorative keepsake plaque for a desk or shelf, made to mark a wedding, graduation or family memory.",
      details: "Size 15 × 20 cm, 8 mm thick\nTabletop stand included\nWood, slate or acrylic finish",
    },
    mg: {
      name: "Takelaka fahatsiarovana Fahatsiarovana",
      tagline: "Refy 15 × 20 cm, miaraka amin'ny fipetrahany",
      description: "Takelaka haingon-trano apetraka eo ambony latabatra na talantalana, tsara hanamarihana mariazy, fahazoana diplaoma na fahatsiarovana fianakaviana.",
    },
  },
  {
    lot: 3,
    category: "electronique",
    name: "Clé USB bois et cuir Tetika",
    tagline: "USB 3.0, boîtier naturel gravable",
    priceAr: 32_000,
    stock: 70,
    featured: false,
    images: ["usb"],
    variants: [
      { label: "16 Go", stock: 20 },
      { label: "32 Go", stock: 30 },
      { label: "64 Go", stock: 20 },
    ],
    custom: { template: "usb", colors: ["vanille"], textMax: 16, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Une clé USB rapide habillée d'un boîtier en bois clair et étui pivotant, personnalisable avec un prénom ou un logo. Appréciée des étudiants comme des entreprises.",
    details: "Interface USB 3.0 compatible USB 2.0\nBoîtier bois naturel 6 × 2 cm\nPersonnalisable sur les deux faces",
    en: {
      name: "Tetika wood and leather USB drive",
      tagline: "USB 3.0, natural engravable casing",
      description: "A fast USB drive in a light wood casing with a swivel cover, ready for a name or logo. Popular with students and businesses alike.",
      details: "USB 3.0 interface, backwards compatible\nNatural wood body, 6 × 2 cm\nCustomisable on both sides",
    },
    mg: {
      name: "Clé USB hazo sy hoditra Tetika",
      tagline: "USB 3.0, azo asiana anarana na famantarana",
      description: "Clé USB haingam-pandeha voarakotra hazo tsotra, azo asiana anarana na marika orinasa. Mety ho an'ny mpianatra sy ny mpiasa birao.",
    },
  },
  {
    lot: 3,
    category: "cuisine",
    name: "Coffret duo deux mugs",
    tagline: "Lot de 2 tasses en grès 30 cl, boîte cadeau",
    priceAr: 24_000,
    stock: 45,
    featured: true,
    images: ["duo-mugs"],
    custom: { template: "mug", colors: ["blanc"], textMax: 20, image: true, surchargeAr: 5_000, imageSurchargeAr: 2_000 },
    description: "Deux tasses en grès blanc mat présentées dans leur coffret cadeau, avec votre création imprimée sur le duo. Idéal pour un couple, un mariage ou la Saint-Valentin.",
    details: "Lot de 2 tasses en grès émaillé, 30 cl chacune\nBoîte cadeau rigide incluse\nPasse au micro-ondes et au lave-vaisselle",
    en: {
      name: "Duo mug gift set",
      tagline: "Set of 2 stoneware mugs (30 cl), gift box",
      description: "Two matt white stoneware mugs presented in a gift box, printed with your custom design. Ideal for couples, weddings or Valentine's Day.",
      details: "Set of 2 glazed stoneware mugs, 30 cl each\nRigid gift box included\nMicrowave and dishwasher safe",
    },
    mg: {
      name: "Boaty fanomezana kaopy roa",
      tagline: "Kaopy tanimanga roa 30 cl, anaty boaty fanomezana",
      description: "Kaopy tanimanga fotsy roa ao anaty boaty fanomezana, asiana ny sarinao na hafatrao. Mety tsara ho an'ny mpifankatia na mariazy.",
    },
  },
];

/**
 * @template {Record<string, unknown>} T
 * @param {T} obj
 * @returns {Omit<T, "lot">}
 */
function omitLot(obj) {
  return /** @type {Omit<T, "lot">} */ (Object.fromEntries(Object.entries(obj).filter(([key]) => key !== "lot")));
}

/**
 * Fusionne le catalogue de base avec les produits enrichis et les nouveaux produits personnalisables.
 * @template {{ name: string }} T
 * @param {readonly T[]} baseProducts
 * @param {{ maxLot?: number }} [options]
 * @returns {T[]}
 */
export function applyCustomCatalog(baseProducts, { maxLot = Infinity } = {}) {
  const upgrades = /** @type {Record<string, (typeof upgradedCustomProducts)[keyof typeof upgradedCustomProducts]>} */ (upgradedCustomProducts);
  const merged = baseProducts.map((p) => {
    const upgrade = upgrades[p.name];
    return upgrade && upgrade.lot <= maxLot ? { ...p, ...omitLot(upgrade) } : p;
  });
  return /** @type {T[]} */ ([...merged, ...newCustomProducts.filter((p) => p.lot <= maxLot).map(omitLot)]);
}

