import { MigrationInterface, QueryRunner } from 'typeorm';

/** Diner profile: birthday, allergies (free text) and marketing consent. */
export class CustomerProfileDetails1762600000000 implements MigrationInterface {
  name = 'CustomerProfileDetails1762600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE customer_profiles
        ADD COLUMN birth_date date,
        ADD COLUMN allergies text,
        ADD COLUMN marketing_opt_in boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE customer_profiles
        DROP COLUMN marketing_opt_in,
        DROP COLUMN allergies,
        DROP COLUMN birth_date
    `);
  }
}
