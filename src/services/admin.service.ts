import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Admin } from '../entities/admin.entity';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Admin)
    private adminRepository: Repository<Admin>,
  ) {}

  async isAdmin(telegramId: string): Promise<boolean> {
    const admin = await this.adminRepository.findOne({
      where: { telegramId, isActive: true }
    });
    return !!admin;
  }

  async addAdmin(adminData: Partial<Admin>): Promise<Admin> {
    const admin = this.adminRepository.create(adminData);
    return await this.adminRepository.save(admin);
  }

  async getAllAdmins(): Promise<Admin[]> {
    return await this.adminRepository.find({
      where: { isActive: true }
    });
  }

  async deactivateAdmin(telegramId: string): Promise<void> {
    await this.adminRepository.update({ telegramId }, { isActive: false });
  }
}

