-- Réglages des produits (phase 8, partie A) : stock par taille et par couleur, surface imprimable par taille,
-- techniques de fabrication (prix et jours), format des créations, étape « Fabriquée » de chaque objet.
-- Rien n'est supprimé : les cases de stock existantes gardent leur identifiant (paniers et commandes) avec une couleur vide.

-- DropIndex
DROP INDEX "ProductVariant_productId_label_key";

-- AlterTable
ALTER TABLE "Customization" ADD COLUMN     "format" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "readyAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "madeAt" TIMESTAMP(3),
ADD COLUMN     "makeBy" TIMESTAMP(3),
ADD COLUMN     "variantColor" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "customEmbroidery" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "customEmbroideryCents" INTEGER NOT NULL DEFAULT 500000,
ADD COLUMN     "customEmbroideryMaxDays" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "customEmbroideryMinDays" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "customPrint" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "customPrintMaxDays" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "customPrintMinDays" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "customThreadAreaCents" INTEGER NOT NULL DEFAULT 200000,
ADD COLUMN     "customThreadAreaCm2" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "customThreadColorCents" INTEGER NOT NULL DEFAULT 100000,
ADD COLUMN     "customThreadColors" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "customWeaving" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "customWeavingCents" INTEGER,
ADD COLUMN     "customWeavingMaxDays" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "customWeavingMinDays" INTEGER NOT NULL DEFAULT 2;

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "color" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "PrintArea" (
    "productId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "widthMm" INTEGER NOT NULL,
    "heightMm" INTEGER NOT NULL,

    CONSTRAINT "PrintArea_pkey" PRIMARY KEY ("productId","label")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_productId_label_color_key" ON "ProductVariant"("productId", "label", "color");

-- AddForeignKey
ALTER TABLE "PrintArea" ADD CONSTRAINT "PrintArea_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Broderie proposée sur les cinq textiles confirmés par le propriétaire (24/12/2026), au barème par défaut.
UPDATE "Product" SET "customEmbroidery" = true WHERE "customTemplate" IN ('tshirt', 'babybody', 'totebag', 'cap', 'cushion');
