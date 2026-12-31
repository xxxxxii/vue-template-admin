import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { env } from '../env'
import { FrontendModule } from '../frontend/frontend.module'
import { getDbConfig } from './db.config'
import { BigScreenEntity } from './entities/big-screen.entity'
import { MenuEntity } from './entities/menu.entity'
import { MetaEntity } from './entities/meta.entity'
import { RoleEntity } from './entities/role.entity'
import { UserEntity } from './entities/user.entity'
import { SeedService } from './seed.service'

const db = getDbConfig()

@Module({
  imports: [
    FrontendModule,
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: db.host,
      port: db.port,
      username: db.user,
      password: db.password,
      database: db.database,
      charset: 'utf8mb4',
      entities: [UserEntity, RoleEntity, MenuEntity, BigScreenEntity, MetaEntity],
      synchronize: env('DB_SYNCHRONIZE', 'true') !== 'false',
    }),
    TypeOrmModule.forFeature([UserEntity, RoleEntity, MenuEntity, BigScreenEntity, MetaEntity]),
  ],
  providers: [SeedService],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
