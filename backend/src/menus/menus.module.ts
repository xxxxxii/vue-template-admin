import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { MenuEntity } from '../database/entities/menu.entity'
import { MenusController } from './menus.controller'
import { MenusService } from './menus.service'

@Module({
  imports: [TypeOrmModule.forFeature([MenuEntity])],
  controllers: [MenusController],
  providers: [MenusService],
})
export class MenusModule {}
