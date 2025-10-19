import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order, OrderStatus } from '../entities/order.entity';

@Injectable()
export class OrderService {
  constructor(
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
  ) {}

  async createOrder(orderData: Partial<Order>): Promise<Order> {
    const order = this.orderRepository.create(orderData);
    return await this.orderRepository.save(order);
  }

  async findAll(): Promise<Order[]> {
    return await this.orderRepository.find({
      order: { createdAt: 'ASC' }
    });
  }

  async findById(id: number): Promise<Order> {
    return await this.orderRepository.findOne({ where: { id } });
  }

  async updateStatus(id: number, status: OrderStatus, adminId?: string): Promise<Order> {
    const updateData: Partial<Order> = { status };
    if (adminId) {
      updateData.assignedAdminId = adminId;
    }
    
    await this.orderRepository.update(id, updateData);
    return await this.findById(id);
  }

  async deleteOrder(id: number): Promise<void> {
    await this.orderRepository.delete(id);
  }

  async getOrdersByStatus(status: OrderStatus): Promise<Order[]> {
    return await this.orderRepository.find({
      where: { status },
      order: { createdAt: 'ASC' }
    });
  }
}

