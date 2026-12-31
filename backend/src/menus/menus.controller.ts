import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common'

import type { MenuItem } from '../common/types'
import { MenusService, type MenuQuery } from './menus.service'

@Controller('menus')
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  @Get()
  tree(@Query() query: MenuQuery): Promise<MenuItem[]> {
    return this.menusService.tree(query)
  }

  @Post()
  create(@Body() body: Partial<MenuItem>): Promise<MenuItem> {
    return this.menusService.create(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Partial<MenuItem>): Promise<MenuItem> {
    return this.menusService.update(Number(id), body)
  }

  @Delete(':id')
  delete(@Param('id') id: string): Promise<null> {
    return this.menusService.delete(Number(id))
  }
}
