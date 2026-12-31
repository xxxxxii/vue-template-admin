import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common'

import type { PageQuery, PageResult, RoleItem } from '../common/types'
import { RolesService } from './roles.service'

@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  list(@Query() query: PageQuery): Promise<PageResult<RoleItem>> {
    return this.rolesService.list(query)
  }

  @Post()
  create(@Body() body: Partial<RoleItem>): Promise<RoleItem> {
    return this.rolesService.create(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Partial<RoleItem>): Promise<RoleItem> {
    return this.rolesService.update(Number(id), body)
  }

  @Delete(':id')
  delete(@Param('id') id: string): Promise<null> {
    return this.rolesService.delete(Number(id))
  }
}
