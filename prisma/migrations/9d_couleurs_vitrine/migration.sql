-- Données seulement (aucun changement de schéma) : les couleurs que la boutique montre, confirmées par le propriétaire le
-- 30/12/2026, et le tressage du coussin (au prix d'une impression : "customWeavingCents" reste vide).
-- Ne touche qu'un produit resté sur « blanc » seul et sans stock par couleur : un réglage du vendeur n'est jamais écrasé.
-- Sans effet sur une base vide (base fantôme de migrations.test.ts) ; rejouable.
UPDATE "Product" p
SET "customColors" = v.colors,
    "customWeaving" = p."customWeaving" OR v.weaving
FROM (
  VALUES
    ('casquette-en-coton-masoandro', 'blanc,jaune,rose', false),
    ('gourde-isotherme-foret', 'blanc,rose,jaune,lilas,vanille', false),
    ('tote-bag-en-coton-lamba', 'blanc,vert', false),
    ('coque-de-telephone-finday', 'blanc,indigo', false),
    ('coussin-personnalise-fialana', 'blanc,jaune', true)
) AS v(slug, colors, weaving)
WHERE p."slug" = v.slug
  AND p."customColors" = 'blanc'
  AND NOT EXISTS (SELECT 1 FROM "ProductVariant" pv WHERE pv."productId" = p."id" AND pv."color" <> '');
