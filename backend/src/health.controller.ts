import { Controller, Get } from '@nestjs/common'
import { DataSource } from 'typeorm'

import { Public } from './auth/public.decorator'
import { getDbConfig } from './database/db.config'
import { FrontendReaderService } from './frontend/frontend-reader.service'

@Controller('health')
export class HealthController {
  constructor(
    private readonly reader: FrontendReaderService,
    private readonly dataSource: DataSource,
  ) {}

  @Public()
  @Get()
  async check() {
    const pkg = this.reader.getFrontendPackage()
    const db = getDbConfig()
    const count = async (table: string): Promise<number> => {
      const rows = await this.dataSource.query(`SELECT COUNT(*) AS total FROM \`${table}\``)
      return Number(rows[0]?.total ?? 0)
    }

    return {
      status: 'ok',
      database: {
        type: 'mysql',
        host: db.host,
        port: db.port,
        name: db.database,
        menus: await count('sys_menu'),
        roles: await count('sys_role'),
        users: await count('sys_user'),
        screens: await count('sys_big_screen'),
      },
      frontend: {
        dir: this.reader.frontendDir,
        name: pkg.name,
        version: pkg.version,
        docs: this.reader.readDocumentationMenus().length,
      },
    }
  }
}
