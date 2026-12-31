import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common'

import type { BigScreen } from '../common/types'
import { BigScreensService } from './big-screens.service'

@Controller('big-screens')
export class BigScreensController {
  constructor(private readonly service: BigScreensService) {}

  @Get('display')
  display(): Promise<BigScreen[]> {
    return this.service.display()
  }

  @Get()
  list(): Promise<BigScreen[]> {
    return this.service.list()
  }

  @Put(':id/versions/:version/publish')
  publish(@Param('id') id: string, @Param('version') version: string): Promise<BigScreen> {
    return this.service.publish(decodeURIComponent(id), decodeURIComponent(version))
  }

  @Put(':id/versions/:version/enable')
  enable(@Param('id') id: string, @Param('version') version: string): Promise<BigScreen> {
    return this.service.enable(decodeURIComponent(id), decodeURIComponent(version))
  }

  @Put()
  replaceAll(@Body() body: unknown): Promise<BigScreen[]> {
    return this.service.replaceAll(body)
  }

  @Post()
  create(@Body() body: unknown): Promise<BigScreen> {
    return this.service.create(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: unknown): Promise<BigScreen> {
    return this.service.update(decodeURIComponent(id), body)
  }

  @Delete(':id')
  delete(@Param('id') id: string): Promise<null> {
    return this.service.delete(decodeURIComponent(id))
  }
}
