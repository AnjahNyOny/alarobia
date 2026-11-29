-- Données seulement (aucun changement de schéma) : tailles S, M, L, XL du Short en coton Tsara
-- (somme égale au stock existant du produit : 12, 20, 18, 10 pour le stock initial de 60).
-- Sans effet sur une base vide (base fantôme de migrations.test.ts) ; rejouable sans doublon
-- et respecte les tailles déjà saisies dans le back-office.
INSERT INTO "ProductVariant" ("id", "productId", "label", "stock", "position")
SELECT 'var' || replace(gen_random_uuid()::text, '-', ''),
       p."id",
       v.label,
       v.stock,
       v.position
FROM "Product" p
CROSS JOIN LATERAL (
  VALUES
    ('S',  floor(p."stock" * 12.0 / 60)::integer, 0),
    ('M',  floor(p."stock" * 20.0 / 60)::integer, 1),
    ('L',  floor(p."stock" * 18.0 / 60)::integer, 2),
    ('XL', GREATEST(0, p."stock" - floor(p."stock" * 12.0 / 60)::integer - floor(p."stock" * 20.0 / 60)::integer - floor(p."stock" * 18.0 / 60)::integer), 3)
) AS v(label, stock, position)
WHERE p."slug" = 'short-en-coton-tsara'
  AND NOT EXISTS (SELECT 1 FROM "ProductVariant" pv WHERE pv."productId" = p."id");
