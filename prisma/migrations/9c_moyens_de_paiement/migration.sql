-- Partie F de la phase 8 : chaque moyen de paiement s'éteint sans effacer son numéro.
-- Allumés par défaut : rien ne change pour la boutique en service.
ALTER TABLE "StoreSettings" ADD COLUMN     "airtelMoneyOpen" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "codOpen" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "mvolaOpen" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "orangeMoneyOpen" BOOLEAN NOT NULL DEFAULT true;
