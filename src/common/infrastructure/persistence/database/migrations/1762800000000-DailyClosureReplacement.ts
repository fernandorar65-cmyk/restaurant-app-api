import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A daily closure can be replaced (re-closing the date with fresh figures):
 * the previous one stays as superseded history, so a date may have several
 * closures but only one current.
 */
export class DailyClosureReplacement1762800000000 implements MigrationInterface {
  name = 'DailyClosureReplacement1762800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "daily_closures" DROP CONSTRAINT "uq_daily_closures_restaurant_date"`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_closures" ADD "superseded_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_closures" ADD "superseded_by_closure_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_closures" ADD "replacement_reason" character varying(500)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_daily_closures_current" ON "daily_closures" ("restaurant_id", "business_date") WHERE superseded_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Only possible while no date has been closed twice.
    await queryRunner.query(`DROP INDEX "public"."uq_daily_closures_current"`);
    await queryRunner.query(
      `ALTER TABLE "daily_closures" DROP COLUMN "replacement_reason"`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_closures" DROP COLUMN "superseded_by_closure_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_closures" DROP COLUMN "superseded_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_closures" ADD CONSTRAINT "uq_daily_closures_restaurant_date" UNIQUE ("restaurant_id", "business_date")`,
    );
  }
}
