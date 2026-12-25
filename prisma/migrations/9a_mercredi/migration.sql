-- CreateTable
CREATE TABLE "WednesdayPick" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "productId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "titleEn" TEXT NOT NULL DEFAULT '',
    "titleMg" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WednesdayPick_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WednesdayPick_date_key" ON "WednesdayPick"("date");

-- CreateIndex
CREATE INDEX "WednesdayPick_productId_idx" ON "WednesdayPick"("productId");

-- AddForeignKey
ALTER TABLE "WednesdayPick" ADD CONSTRAINT "WednesdayPick_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

