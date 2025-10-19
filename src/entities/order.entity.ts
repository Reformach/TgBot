import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum OrderStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  projectName: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'date', nullable: true })
  desiredDeadline: Date;

  @Column({ type: 'varchar', length: 50 })
  customerTelegramId: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  customerUsername: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  customerFirstName: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  customerLastName: string;

  @Column({
    type: 'simple-enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING
  })
  status: OrderStatus;

  @Column({ type: 'varchar', length: 50, nullable: true })
  assignedAdminId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

