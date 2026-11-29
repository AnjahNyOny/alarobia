-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "variantId" TEXT,
ADD COLUMN     "variantLabel" TEXT;

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductVariant_productId_idx" ON "ProductVariant"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_productId_label_key" ON "ProductVariant"("productId", "label");

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Données : tailles S, M, L, XL du T-shirt Essentiel blanc (somme égale au stock existant du produit :
-- 25, 40, 35, 20 pour le stock initial de 120). Sans effet sur une base vide ; rejouable sans doublon.
INSERT INTO "ProductVariant" ("id", "productId", "label", "stock", "position")
SELECT 'var' || replace(gen_random_uuid()::text, '-', ''),
       p."id",
       v.label,
       v.stock,
       v.position
FROM "Product" p
CROSS JOIN LATERAL (
  VALUES
    ('S',  floor(p."stock" * 25.0 / 120)::integer, 0),
    ('M',  floor(p."stock" * 40.0 / 120)::integer, 1),
    ('L',  floor(p."stock" * 35.0 / 120)::integer, 2),
    ('XL', GREATEST(0, p."stock" - floor(p."stock" * 25.0 / 120)::integer - floor(p."stock" * 40.0 / 120)::integer - floor(p."stock" * 35.0 / 120)::integer), 3)
) AS v(label, stock, position)
WHERE p."slug" = 't-shirt-essentiel-blanc'
  AND NOT EXISTS (SELECT 1 FROM "ProductVariant" pv WHERE pv."productId" = p."id");
