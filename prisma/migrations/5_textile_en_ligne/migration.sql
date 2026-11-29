-- Données seulement (aucun changement de schéma) : le t-shirt et le short personnalisables en ligne,
-- à la demande du propriétaire (28/11/2026). Valeurs de prisma/catalog.mjs. Sans effet sur une base vide
-- (base fantôme de migrations.test.ts) ; rejouable sans doublon.

-- T-shirt Essentiel blanc : déjà en production, en brouillon et sans personnalisation (init-production.mjs).
-- Un produit archivé par le vendeur reste archivé ; prix et stock restent ceux du back-office.
UPDATE "Product"
SET "status" = 'ACTIVE',
    "featured" = true,
    "customTemplate" = 'tshirt',
    "customColors" = 'blanc',
    "customTextMax" = 24,
    "customImage" = true,
    "customSurchargeCents" = 500000,
    "updatedAt" = now()
WHERE "slug" = 't-shirt-essentiel-blanc' AND "status" = 'DRAFT';

-- Sa photo devient celle du t-shirt blanc des maquettes, seulement si le vendeur ne l'a pas changée.
UPDATE "ProductImage"
SET "url" = '/products/tshirt-blanc.jpg'
WHERE "url" = '/products/tshirt-2.jpg'
  AND "productId" IN (SELECT "id" FROM "Product" WHERE "slug" = 't-shirt-essentiel-blanc');

-- Short en coton Tsara : nouveau produit. La référence ne suit pas la numérotation du catalogue de
-- démonstration, dont les numéros sont déjà pris en production.
INSERT INTO "Product" ("id", "name", "slug", "tagline", "description", "details", "priceCents", "sku", "stock", "status", "featured", "categoryId",
                       "customTemplate", "customColors", "customTextMax", "customImage", "customSurchargeCents", "createdAt", "updatedAt")
SELECT 'short' || replace(gen_random_uuid()::text, '-', ''),
       'Short en coton Tsara',
       'short-en-coton-tsara',
       'Molleton léger, taille élastiquée',
       'Un short souple en coton épais écru, taille élastiquée avec cordon de serrage et poches latérales.',
       E'100 % coton, 260 g/m²\nTaille élastiquée, cordon\nLavage à 30 °C',
       3200000, 'AL-VAN-TSARA', 60, 'ACTIVE', true, c."id",
       'short', 'blanc', 16, true, 400000, now(), now()
FROM "Category" c
WHERE c."slug" = 'vannerie-textile'
  AND NOT EXISTS (SELECT 1 FROM "Product" WHERE "slug" = 'short-en-coton-tsara' OR "sku" = 'AL-VAN-TSARA');

INSERT INTO "ProductImage" ("id", "productId", "url", "position")
SELECT 'img' || replace(gen_random_uuid()::text, '-', ''), p."id", '/products/short-coton.jpg', 0
FROM "Product" p
WHERE p."slug" = 'short-en-coton-tsara'
  AND NOT EXISTS (SELECT 1 FROM "ProductImage" i WHERE i."productId" = p."id");

INSERT INTO "ProductTranslation" ("id", "productId", "locale", "name", "tagline", "description", "details")
SELECT 'tr' || replace(gen_random_uuid()::text, '-', ''), p."id", t.locale, t.name, t.tagline, t.description, t.details
FROM "Product" p
CROSS JOIN (VALUES
  ('en', 'Tsara cotton shorts', 'Soft fleece, elasticated waist',
   'Relaxed shorts in heavyweight ecru cotton, with an elasticated drawstring waist and side pockets.',
   E'100% cotton, 260 g/m²\nElasticated drawstring waist\nWash at 30 °C'),
  ('mg', 'Short landihazo Tsara', 'Landihazo malefaka, misy tady eo amin''ny andilany',
   'Short malalaka vita amin''ny landihazo matevina miloko fotsy matroka, misy tady sy paosy eo amin''ny sisiny.',
   '')
) AS t(locale, name, tagline, description, details)
WHERE p."slug" = 'short-en-coton-tsara'
ON CONFLICT ("productId", "locale") DO NOTHING;
