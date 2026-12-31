import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { BigScreenEntity } from '../database/entities/big-screen.entity'
import { BigScreensController } from './big-screens.controller'
import { BigScreensService } from './big-screens.service'

@Module({
  imports: [TypeOrmModule.forFeature([BigScreenEntity])],
  controllers: [BigScreensController],
  providers: [BigScreensService],
})
export class BigScreensModule {}
