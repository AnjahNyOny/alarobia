-- Partie E de la phase 8 : cadeau à la commande, dates d'envoi et de remise du colis.
-- Colonnes ajoutées avec une valeur par défaut : les commandes existantes ne changent pas.
ALTER TABLE "Order" ADD COLUMN     "deliveredAt" TIMESTAMP(3),
ADD COLUMN     "gift" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "giftAnonymous" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "giftMessage" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "giftNoPrices" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "senderName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "senderPhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "shippedAt" TIMESTAMP(3);
