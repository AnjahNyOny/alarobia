-- AlterTable
ALTER TABLE "Customization" ADD COLUMN     "data" TEXT,
ADD COLUMN     "previewBack" TEXT,
ADD COLUMN     "printBack" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "customImageSurchargeCents" INTEGER NOT NULL DEFAULT 0;

-- Tarifs par image supplémentaire pour les produits personnalisables du catalogue (idempotent).
UPDATE "Product" SET "customImageSurchargeCents" = 150000 WHERE "slug" = 'tasse-en-gres-vato' AND "customImageSurchargeCents" = 0;
UPDATE "Product" SET "customImageSurchargeCents" = 250000 WHERE "slug" = 't-shirt-essentiel-blanc' AND "customImageSurchargeCents" = 0;
UPDATE "Product" SET "customImageSurchargeCents" = 200000 WHERE "slug" = 'short-en-coton-tsara' AND "customImageSurchargeCents" = 0;
