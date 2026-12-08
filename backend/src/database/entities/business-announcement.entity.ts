import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Company } from './company.entity.js';

@Entity('business_announcements')
export class BusinessAnnouncement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 120 })
  title!: string;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl?: string | null;

  @Column({ type: 'date' })
  publishDate!: string;

  @Column({ type: 'date', nullable: true })
  expiresAt?: string | null;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: 'published' | 'draft';

  @ManyToOne(() => Company, (company) => company.announcements, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company!: Relation<Company>;
}
