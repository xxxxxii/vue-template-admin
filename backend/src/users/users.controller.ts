import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common'

import type { PageQuery, PageResult, UserItem } from '../common/types'
import { UsersService } from './users.service'

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list(@Query() query: PageQuery): Promise<PageResult<UserItem>> {
    return this.usersService.list(query)
  }

  @Post()
  create(@Body() body: Partial<UserItem>): Promise<UserItem> {
    return this.usersService.create(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Partial<UserItem>): Promise<UserItem> {
    return this.usersService.update(Number(id), body)
  }

  @Delete(':id')
  delete(@Param('id') id: string): Promise<null> {
    return this.usersService.delete(Number(id))
  }
}
