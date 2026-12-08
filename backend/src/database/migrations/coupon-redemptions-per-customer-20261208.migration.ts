import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CouponRedemptionsPerCustomer20261208010000 implements MigrationInterface {
  name = 'CouponRedemptionsPerCustomer20261208010000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // A customer may now have several redemption rows for the same coupon.
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_coupon_redemptions_coupon_customer"');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_coupon_redemptions_coupon_customer" ON "coupon_redemptions" ("couponId", "customerId")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_coupon_redemptions_coupon_customer"');
    // Restore the former constraint only when existing data has no repeated uses.
    await queryRunner.query(`DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM "coupon_redemptions"
        GROUP BY "couponId", "customerId" HAVING COUNT(*) > 1
      ) THEN
        CREATE UNIQUE INDEX IF NOT EXISTS "UQ_coupon_redemptions_coupon_customer" ON "coupon_redemptions" ("couponId", "customerId");
      END IF;
    END $$`);
  }
}
