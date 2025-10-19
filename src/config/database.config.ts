import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Order } from '../entities/order.entity';
import { Admin } from '../entities/admin.entity';

export const databaseConfig: TypeOrmModuleOptions = {
  type: 'sqlite',
  database: process.env.DATABASE_PATH || './database.sqlite',
  entities: [Order, Admin],
  synchronize: true, // В продакшене должно быть false
  logging: process.env.NODE_ENV === 'development',
};

