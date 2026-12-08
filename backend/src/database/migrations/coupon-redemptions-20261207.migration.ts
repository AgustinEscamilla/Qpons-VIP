import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CouponRedemptions20261207000000 implements MigrationInterface {
  name = 'CouponRedemptions20261207000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "qrToken" character varying(64) DEFAULT gen_random_uuid()::text');
    await queryRunner.query('ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "maxRedemptions" integer NOT NULL DEFAULT 1');
    await queryRunner.query('UPDATE "coupons" SET "qrToken" = gen_random_uuid()::text WHERE "qrToken" IS NULL');
    await queryRunner.query('ALTER TABLE "coupons" ALTER COLUMN "qrToken" SET NOT NULL');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "UQ_coupons_qrToken" ON "coupons" ("qrToken")');
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "coupon_redemptions" (
      "id" SERIAL NOT NULL,
      "couponId" integer NOT NULL,
      "customerId" integer NOT NULL,
      "redeemedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      CONSTRAINT "PK_coupon_redemptions_id" PRIMARY KEY ("id"),
      CONSTRAINT "FK_coupon_redemptions_coupon" FOREIGN KEY ("couponId") REFERENCES "coupons"("id") ON DELETE CASCADE,
      CONSTRAINT "FK_coupon_redemptions_customer" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE CASCADE
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "UQ_coupon_redemptions_coupon_customer" ON "coupon_redemptions" ("couponId", "customerId")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "coupon_redemptions"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_coupons_qrToken"');
    await queryRunner.query('ALTER TABLE "coupons" DROP COLUMN IF EXISTS "maxRedemptions"');
    await queryRunner.query('ALTER TABLE "coupons" DROP COLUMN IF EXISTS "qrToken"');
  }
}
