import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'

import { FrontendReaderService } from '../frontend/frontend-reader.service'
import { BigScreenEntity } from './entities/big-screen.entity'
import { MenuEntity } from './entities/menu.entity'
import { MetaEntity } from './entities/meta.entity'
import { RoleEntity } from './entities/role.entity'
import { UserEntity } from './entities/user.entity'
import { createSeed } from './seed-data'

/** 首次启动时从 vue-template 前端工程读取数据并写入 MySQL */
@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name)

  constructor(
    private readonly dataSource: DataSource,
    private readonly reader: FrontendReaderService,
    @InjectRepository(MetaEntity) private readonly metaRepo: Repository<MetaEntity>,
  ) {}

  async onModuleInit(): Promise<void> {
    const seeded = await this.metaRepo.findOne({ where: { metaKey: 'seeded' } })
    if (seeded) return

    const seed = createSeed(this.reader)
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(MenuEntity).save(seed.menus)
      await manager.getRepository(RoleEntity).save(seed.roles)
      await manager.getRepository(UserEntity).save(seed.users)
      if (seed.screens.length) {
        await manager.getRepository(BigScreenEntity).save(
          seed.screens.map((screen, index) => ({
            id: String(screen.id),
            name: String(screen.name ?? '未命名大屏'),
            sort: index + 1,
            data: screen,
          })),
        )
      }
      await manager
        .getRepository(MetaEntity)
        .save({ metaKey: 'seeded', value: new Date().toISOString() })
    })

    this.logger.log(
      `已从前端工程 ${this.reader.frontendDir} 初始化数据库：菜单 ${seed.menus.length} 项、角色 ${seed.roles.length} 个、用户 ${seed.users.length} 个、大屏 ${seed.screens.length} 个`,
    )
  }
}
