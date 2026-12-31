import { Module } from '@nestjs/common'

import { AuthModule } from './auth/auth.module'
import { BigScreensModule } from './big-screens/big-screens.module'
import { DatabaseModule } from './database/database.module'
import { FrontendModule } from './frontend/frontend.module'
import { HealthController } from './health.controller'
import { MenusModule } from './menus/menus.module'
import { RolesModule } from './roles/roles.module'
import { UsersModule } from './users/users.module'

@Module({
  imports: [
    FrontendModule,
    DatabaseModule,
    AuthModule,
    UsersModule,
    RolesModule,
    MenusModule,
    BigScreensModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
