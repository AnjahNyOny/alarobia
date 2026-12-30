// Produits de la collection « univers » que la boutique n'avait pas (docs/redesign/univers/PRODUITS.md). Prix validés par
// le propriétaire le 26/12/2026 ; il n'a pas encore de fournisseur : stock à zéro, et toujours en brouillon.
//
// Pas réunis à catalog.mjs : la démonstration et ses tests n'en dépendent pas. Six sont prêts pour L'établi ; cinq attendent
// encore leur photo et leur gabarit : affiche encadrée, plaid, sous-verre, badge, grand tapis de bureau.
// `ajouter-produits.mjs` ajoute les premiers à une base déjà en service, et laisse les autres de côté.
//
// Aucune matière précise, aucun poids ni dimension : le vendeur les écrit une fois l'objet choisi. Malgache à relire.

const TAILLES = ["S", "M", "L", "XL"].map((label) => ({ label, stock: 0 }));

export const universProducts = [
  {
    category: "vannerie-textile", name: "T-shirt ample Lalana", tagline: "Coupe large, grand dessin au dos",
    priceAr: 35_000, stock: 0, images: ["tshirt-ample"], variants: TAILLES,
    custom: { template: "loosetshirt", colors: ["blanc", "vanille", "rose", "indigo", "noir"], textMax: 28, image: true, surchargeAr: 5_000, imageSurchargeAr: 2_500 },
    description: "Un T-shirt à la coupe large, aux épaules tombantes. Son dos laisse la place d'une affiche entière, avec un prénom dedans.",
    details: "Coupe ample\nImpression devant et dos\nLavage à 30 °C sur l'envers",
    en: { name: "Lalana loose T-shirt", tagline: "Wide cut, big design on the back", description: "A wide-cut T-shirt with dropped shoulders. The back has room for a whole poster, with a name in it.", details: "Loose fit\nPrinted front and back\nWash at 30 °C inside out" },
    mg: { name: "T-shirt malalaka Lalana", tagline: "Malalaka, misy sary lehibe ao an-damosina", description: "T-shirt malalaka tsara. Omby sary lehibe iray manontolo ny lamosina, miaraka amin'ny anarana ao anatiny." },
  },
  {
    category: "vannerie-textile", name: "Sweat col rond Maraina", tagline: "Sans capuche, pour les matins frais",
    priceAr: 60_000, stock: 0, images: ["sweat-col-rond"], variants: TAILLES,
    custom: { template: "crewneck", colors: ["blanc", "vanille", "foret", "indigo", "noir"], textMax: 28, image: true, surchargeAr: 6_000, imageSurchargeAr: 2_500 },
    description: "Un sweat simple à col rond, sans poche ni capuche : tout le devant est libre pour le dessin.",
    details: "Col, poignets et bas en côtes\nImpression sur le devant\nLavage à 30 °C sur l'envers",
    en: { name: "Maraina crewneck sweatshirt", tagline: "No hood, for cool mornings", description: "A plain crewneck sweatshirt with no pocket and no hood: the whole front is free for the design.", details: "Ribbed collar, cuffs and hem\nPrinted on the front\nWash at 30 °C inside out" },
    mg: { name: "Sweat tsy misy satroka Maraina", tagline: "Ho an'ny maraina mangatsiaka", description: "Sweat tsotra tsy misy paosy na satroka: malalaka ho an'ny sary ny anoloana manontolo." },
  },
  {
    category: "maison", name: "Affiche encadrée Rindrina", tagline: "Votre nom en tête d'affiche, cadre en bois",
    priceAr: 38_000, stock: 0, images: ["affiche"],
    custom: { template: "poster", colors: ["blanc"], textMax: 28, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Une affiche imprimée à votre nom, déjà dans son cadre en bois clair. Il ne reste qu'à l'accrocher.",
    details: "Affiche imprimée et cadre compris\nFormat portrait\nNettoyer avec un chiffon sec",
    en: { name: "Rindrina framed poster", tagline: "Your name at the top of the bill, wooden frame", description: "A poster printed with your name, already in its light wood frame. All that is left is to hang it.", details: "Printed poster and frame included\nPortrait format\nClean with a dry cloth" },
    mg: { name: "Afisy misy cadre Rindrina", tagline: "Ny anaranao eo amin'ny afisy, cadre hazo", description: "Afisy vita pirinty misy ny anaranao, efa ao anaty cadre hazo. Ahantona fotsiny sisa." },
  },
  {
    category: "vannerie-textile", name: "Bob Tanamasoandro", tagline: "Bord rond, le nom sur le devant",
    priceAr: 26_000, stock: 0, images: ["bob"],
    custom: { template: "buckethat", colors: ["blanc", "vanille", "noir"], textMax: 16, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un bob en tissu à bord rond, pour le soleil et les concerts. Un prénom ou un petit dessin sur le devant.",
    details: "Bord souple et surpiqué\nDessin sur le devant\nLavage à la main",
    en: { name: "Tanamasoandro bucket hat", tagline: "Round brim, the name on the front", description: "A fabric bucket hat with a round brim, for sunshine and concerts. A name or a small design on the front.", details: "Soft stitched brim\nDesign on the front\nHand wash" },
    mg: { name: "Satroka bob Tanamasoandro", tagline: "Boribory ny sisiny, eo anoloana ny anarana", description: "Satroka lamba boribory sisiny, ho an'ny masoandro sy ny fampisehoana. Anarana na sary kely eo anoloana." },
  },
  {
    category: "vannerie-textile", name: "Bonnet Ririnina", tagline: "Maille côtelée à revers",
    priceAr: 22_000, stock: 0, images: ["bonnet"],
    custom: { template: "beanie", colors: ["blanc", "bordeaux", "noir"], textMax: 14, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un bonnet en maille côtelée, pour l'hiver des Hautes Terres. Le prénom se met sur le revers.",
    details: "Maille côtelée, revers large\nDessin sur le revers\nLavage à la main",
    en: { name: "Ririnina beanie", tagline: "Ribbed knit with a cuff", description: "A ribbed knit beanie for Highlands winters. The name goes on the cuff.", details: "Ribbed knit, wide cuff\nDesign on the cuff\nHand wash" },
    mg: { name: "Satroka mafana Ririnina", tagline: "Kenona, misy valiny", description: "Satroka kenona ho an'ny ririnina eto afovoan-tany. Apetraka eo amin'ny valiny ny anarana." },
  },
  {
    category: "cuisine", name: "Gobelet isotherme Dian-dalana", tagline: "Couvercle clair, pour le taxi-be ou le bureau",
    priceAr: 48_000, stock: 0, images: ["gobelet"],
    custom: { template: "tumbler", colors: ["blanc", "lilas", "noir"], textMax: 20, image: true, surchargeAr: 4_000, imageSurchargeAr: 2_000 },
    description: "Un gobelet à couvercle qui garde le café chaud et le jus frais, avec votre dessin dessus.",
    details: "Double paroi, couvercle transparent\nImpression sur le devant\nLavage à la main",
    en: { name: "Dian-dalana insulated tumbler", tagline: "Clear lid, for the bus or the office", description: "A lidded tumbler that keeps coffee hot and juice cold, with your design on it.", details: "Double wall, clear lid\nPrinted on the front\nHand wash" },
    mg: { name: "Kaopy mitahiry hafanana Dian-dalana", tagline: "Misy sarony mangarahara, ho an'ny taxi-be na birao", description: "Kaopy misy sarony, mitazona ny kafe ho mafana sy ny ranom-boankazo ho mangatsiaka, miaraka amin'ny sarinao." },
  },
  {
    category: "vannerie-textile", name: "Trousse Pensilihazo", tagline: "Toile et fermeture à glissière",
    priceAr: 15_000, stock: 0, images: ["trousse"],
    custom: { template: "pouch", colors: ["blanc", "vanille", "noir"], textMax: 20, image: true, surchargeAr: 3_000, imageSurchargeAr: 1_500 },
    description: "Une trousse en toile pour les crayons, le maquillage ou les câbles. Avec un nom dessus, elle revient toujours.",
    details: "Toile, fermeture à glissière\nImpression sur une face\nLavage à 30 °C",
    en: { name: "Pensilihazo pouch", tagline: "Canvas with a zip", description: "A canvas pouch for pencils, make-up or cables. With a name on it, it always comes back.", details: "Canvas, zip fastening\nPrinted on one side\nWash at 30 °C" },
    mg: { name: "Kitapo kely Pensilihazo", tagline: "Lamba matevina misy zipo", description: "Kitapo kely lamba ho an'ny pensilihazo, makiazy na tariby. Misy anarana ka tsy very." },
  },
  {
    category: "maison", name: "Plaid Alina", tagline: "Doux, avec un grand dessin",
    priceAr: 65_000, stock: 0, images: ["plaid"],
    custom: { template: "blanket", colors: ["blanc"], textMax: 28, image: true, surchargeAr: 8_000, imageSurchargeAr: 3_000 },
    description: "Un plaid doux imprimé sur toute sa surface : une affiche de cinéma sous laquelle on regarde des films.",
    details: "Tissu doux, bords ourlés\nImpression sur une face\nLavage à 30 °C, pas de sèche-linge",
    en: { name: "Alina blanket", tagline: "Soft, with a big design", description: "A soft blanket printed all over: a film poster to watch films under.", details: "Soft fabric, hemmed edges\nPrinted on one side\nWash at 30 °C, do not tumble dry" },
    mg: { name: "Bodofotsy malefaka Alina", tagline: "Malefaka, misy sary lehibe", description: "Bodofotsy malefaka vita pirinty manontolo: toy ny afisin-tsarimihetsika hirakofana mijery horonantsary." },
  },
  {
    category: "cuisine", name: "Sous-verre Latabatra", tagline: "Rond, en céramique",
    priceAr: 6_000, stock: 0, images: ["sous-verre"],
    custom: { template: "coaster", colors: ["blanc"], textMax: 16, image: true, surchargeAr: 2_000, imageSurchargeAr: 1_000 },
    description: "Un petit rond de céramique pour poser sa tasse. À chacun le sien, avec son nom.",
    details: "Céramique\nImpression sur le dessus\nNettoyer avec une éponge douce",
    en: { name: "Latabatra coaster", tagline: "Round, in ceramic", description: "A small ceramic round to rest a mug on. One each, with a name.", details: "Ceramic\nPrinted on top\nClean with a soft sponge" },
    mg: { name: "Fametrahana kaopy Latabatra", tagline: "Boribory, vita amin'ny seramika", description: "Seramika boribory kely hametrahana kaopy. Samy manana ny azy, misy ny anarany." },
  },
  {
    category: "vannerie-textile", name: "Badge Tratra", tagline: "Rond, à épingle",
    priceAr: 4_000, stock: 0, images: ["badge"],
    custom: { template: "badge", colors: ["blanc"], textMax: 14, image: true, surchargeAr: 1_500, imageSurchargeAr: 500 },
    description: "Un badge à accrocher au sac ou à la veste, pour une équipe, une classe ou un mariage.",
    details: "Métal, attache à épingle\nImpression sur le devant\nGarder au sec",
    en: { name: "Tratra badge", tagline: "Round, with a pin", description: "A badge to pin on a bag or a jacket, for a team, a class or a wedding.", details: "Metal, pin fastening\nPrinted on the front\nKeep dry" },
    mg: { name: "Badge Tratra", tagline: "Boribory, misy fanjaitra", description: "Badge ahantona amin'ny kitapo na palitao, ho an'ny ekipa, kilasy na mariazy." },
  },
  {
    category: "electronique", name: "Grand tapis de bureau Sehatra", tagline: "Clavier et souris sur le même dessin",
    priceAr: 45_000, stock: 0, images: ["tapis-bureau"],
    custom: { template: "deskmat", colors: ["blanc"], textMax: 28, image: true, surchargeAr: 5_000, imageSurchargeAr: 2_000 },
    description: "Un très large tapis qui passe sous le clavier et la souris. Le dessin occupe tout le bureau.",
    details: "Dessus en tissu, dessous antidérapant\nImpression sur tout le dessus\nNettoyer avec un chiffon humide",
    en: { name: "Sehatra desk mat", tagline: "Keyboard and mouse on one design", description: "An extra-wide mat that goes under both keyboard and mouse. The design fills the whole desk.", details: "Fabric top, non-slip base\nPrinted all over the top\nClean with a damp cloth" },
    mg: { name: "Karipetra lehibe ho an'ny birao Sehatra", tagline: "Eo ambonin'ny sary iray ny klavie sy ny souris", description: "Karipetra malalaka be apetraka eo ambanin'ny klavie sy ny souris. Mameno ny birao manontolo ny sary." },
  },
];
