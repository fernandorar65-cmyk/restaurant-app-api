import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Front gaps (batch 3): product tags, portion and presentation, and the
 * usual supplier of a supply at each restaurant.
 */
export class CatalogAndStockDetails1762700000000 implements MigrationInterface {
  name = 'CatalogAndStockDetails1762700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE products
        ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
        ADD COLUMN portion varchar(100),
        ADD COLUMN presentation varchar(200)
    `);
    await queryRunner.query(`
      ALTER TABLE restaurant_supplies ADD COLUMN supplier varchar(150)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE restaurant_supplies DROP COLUMN supplier`,
    );
    await queryRunner.query(`
      ALTER TABLE products
        DROP COLUMN presentation,
        DROP COLUMN portion,
        DROP COLUMN tags
    `);
  }
}
