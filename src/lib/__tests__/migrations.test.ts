import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDatabase, dropSchema, prismaEnv, ROOT, scratchSchema } from "@/test/database";

/*
 * La production applique prisma/migrations (`prisma migrate deploy`), le développement et les tests appliquent
 * le schéma directement (`prisma db push`). Ce test garde les deux d'accord : un champ ajouté au schéma sans sa
 * migration passerait partout en local et manquerait en production.
 * Prisma rejoue les migrations dans une base fantôme : un schéma temporaire de la base de test.
 */
const shadow = scratchSchema("shadow");

afterAll(() => dropSchema(shadow.schema));

describe("migrations", () => {
  it("décrivent exactement prisma/schema.prisma", () => {
    const diff = spawnSync(
      "npx",
      ["prisma", "migrate", "diff", "--from-migrations", "prisma/migrations", "--to-schema-datamodel", "prisma/schema.prisma", "--shadow-database-url", shadow.url, "--exit-code"],
      // Prisma range le modèle dans le schéma nommé par DATABASE_URL : il doit être celui où les migrations sont rejouées,
      // sinon toutes les tables paraissent ajoutées d'un côté et retirées de l'autre.
      { cwd: ROOT, env: prismaEnv(shadow.url), encoding: "utf8" },
    );
    // 0 : rien à migrer ; 2 : le schéma a changé sans migration (le détail est dans la sortie) ; 1 : erreur.
    expect(diff.status, `${diff.stdout}${diff.stderr}\nLe SQL manquant : la même commande avec --script, à écrire dans prisma/migrations/<date>_<nom>/migration.sql`).toBe(0);
  }, 60_000);

  it("7_tailles_short répartit le stock du short de façon idempotente sans écraser des tailles existantes", async () => {
    const tdb = createTestDatabase("shortmig");
    try {
      const sql = readFileSync(path.join(ROOT, "prisma/migrations/7_tailles_short/migration.sql"), "utf8");
      const category = await tdb.db.category.create({
        data: { slug: "vannerie-textile", name: "Vannerie et textile", description: "Textiles" },
      });
      const product = await tdb.db.product.create({
        data: {
          name: "Short en coton Tsara",
          slug: "short-en-coton-tsara",
          tagline: "Molleton léger, taille élastiquée",
          description: "Short en coton",
          priceCents: 3_200_000,
          sku: "AL-VAN-TSARA",
          stock: 60,
          status: "ACTIVE",
          categoryId: category.id,
        },
      });

      await tdb.db.$executeRawUnsafe(sql);
      const first = await tdb.db.productVariant.findMany({
        where: { productId: product.id },
        orderBy: { position: "asc" },
      });
      expect(first.map((v) => ({ label: v.label, stock: v.stock, position: v.position }))).toEqual([
        { label: "S", stock: 12, position: 0 },
        { label: "M", stock: 20, position: 1 },
        { label: "L", stock: 18, position: 2 },
        { label: "XL", stock: 10, position: 3 },
      ]);
      for (const v of first) expect(v.id).toMatch(/^[a-z0-9]{8,40}$/);

      await tdb.db.$executeRawUnsafe(sql);
      const second = await tdb.db.productVariant.findMany({
        where: { productId: product.id },
        orderBy: { position: "asc" },
      });
      expect(second.map((v) => v.id)).toEqual(first.map((v) => v.id));

      await tdb.db.productVariant.deleteMany({ where: { productId: product.id } });
      await tdb.db.product.update({ where: { id: product.id }, data: { stock: 7 } });
      await tdb.db.$executeRawUnsafe(sql);
      const odd = await tdb.db.productVariant.findMany({
        where: { productId: product.id },
        orderBy: { position: "asc" },
      });
      expect(odd.map((v) => ({ label: v.label, stock: v.stock }))).toEqual([
        { label: "S", stock: 1 },
        { label: "M", stock: 2 },
        { label: "L", stock: 2 },
        { label: "XL", stock: 2 },
      ]);

      await tdb.db.productVariant.deleteMany({ where: { productId: product.id } });
      await tdb.db.productVariant.create({
        data: { productId: product.id, label: "Unique", stock: 7, position: 0 },
      });
      await tdb.db.$executeRawUnsafe(sql);
      const preserved = await tdb.db.productVariant.findMany({
        where: { productId: product.id },
        orderBy: { position: "asc" },
      });
      expect(preserved.map((v) => ({ label: v.label, stock: v.stock, position: v.position }))).toEqual([
        { label: "Unique", stock: 7, position: 0 },
      ]);
    } finally {
      await tdb.drop();
    }
  }, 60_000);
});
