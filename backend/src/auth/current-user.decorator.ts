import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'

import type { UserInfo } from '../common/types'

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UserInfo =>
    (ctx.switchToHttp().getRequest<Request & { user: UserInfo }>().user),
)
