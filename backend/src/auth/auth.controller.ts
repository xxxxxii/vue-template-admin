import { Body, Controller, Get, Post } from '@nestjs/common'

import type { LoginResult, UserInfo } from '../common/types'
import { AuthService } from './auth.service'
import { CurrentUser } from './current-user.decorator'
import { Public } from './public.decorator'

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() body: { username?: string; password?: string }): Promise<LoginResult> {
    return this.authService.login(body?.username ?? '', body?.password ?? '')
  }

  @Get('user-info')
  userInfo(@CurrentUser() user: UserInfo): UserInfo {
    return user
  }

  @Get('permissions')
  permissions(@CurrentUser() user: UserInfo): Promise<string[]> {
    return this.authService.getPermissions(user)
  }

  @Post('logout')
  logout(): null {
    return this.authService.logout()
  }
}
