-- AlterTable
ALTER TABLE "Customization" ADD COLUMN     "side" TEXT NOT NULL DEFAULT 'front',
ADD COLUMN     "textX" INTEGER NOT NULL DEFAULT 50;

-- Données : la personnalisation passe en 2D (photos d'objets blancs, gabarits mug, tshirt, short).
-- Les anciens gabarits (gourde, carnet, tote) n'ont plus de maquette : leurs produits redeviennent ordinaires.
UPDATE "Product" SET "customTemplate" = '' WHERE "customTemplate" NOT IN ('', 'mug', 'tshirt', 'short');
-- Une seule teinte d'objet, celle des photos ; les commandes passées gardent leur copie figée du dessin.
UPDATE "Product" SET "customColors" = 'blanc' WHERE "customTemplate" IN ('mug', 'tshirt', 'short');
