import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BusinessAnnouncements20261208000000 implements MigrationInterface {
  name = 'BusinessAnnouncements20261208000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "business_announcements" (
      "id" SERIAL NOT NULL,
      "title" character varying(120) NOT NULL,
      "content" text NOT NULL,
      "imageUrl" character varying(500),
      "publishDate" date NOT NULL,
      "expiresAt" date,
      "status" character varying(16) NOT NULL DEFAULT 'draft',
      "companyId" integer NOT NULL,
      CONSTRAINT "PK_business_announcements_id" PRIMARY KEY ("id"),
      CONSTRAINT "FK_business_announcements_company" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE,
      CONSTRAINT "CHK_business_announcements_status" CHECK ("status" IN ('published', 'draft'))
    )`);
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_business_announcements_public" ON "business_announcements" ("companyId", "status", "publishDate", "expiresAt")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_business_announcements_public"');
    await queryRunner.query('DROP TABLE IF EXISTS "business_announcements"');
  }
}
