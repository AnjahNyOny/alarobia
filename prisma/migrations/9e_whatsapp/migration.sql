-- Numéro WhatsApp de la boutique, saisi dans les réglages. Vide par défaut : rien ne s'affiche tant qu'il n'est pas renseigné.
ALTER TABLE "StoreSettings" ADD COLUMN     "whatsappNumber" TEXT NOT NULL DEFAULT '';
