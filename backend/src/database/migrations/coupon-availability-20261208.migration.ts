import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CouponAvailability20261208020000 implements MigrationInterface {
  name = 'CouponAvailability20261208020000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "maxCustomers" integer');
    await queryRunner.query('ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "availableFrom" date');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "coupons" DROP COLUMN IF EXISTS "availableFrom"');
    await queryRunner.query('ALTER TABLE "coupons" DROP COLUMN IF EXISTS "maxCustomers"');
  }
}
