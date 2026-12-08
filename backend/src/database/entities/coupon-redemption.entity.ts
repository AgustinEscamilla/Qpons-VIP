import { CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Coupon } from './coupon.entity.js';
import { User } from './user.entity.js';

@Entity('coupon_redemptions')
@Index('UQ_coupon_redemptions_coupon_customer', ['coupon', 'customer'], { unique: true })
export class CouponRedemption {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Coupon, (coupon) => coupon.redemptions, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'couponId' })
  coupon!: Relation<Coupon>;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId' })
  customer!: Relation<User>;

  @CreateDateColumn({ name: 'redeemedAt', type: 'timestamptz' })
  redeemedAt!: Date;
}
