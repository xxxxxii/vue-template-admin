import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'

import { BusinessException, CODE } from '../common/business.exception'
import type { BigScreen } from '../common/types'
import { BigScreenEntity } from '../database/entities/big-screen.entity'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const isRecord = (value: unknown): value is Record<string, any> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

@Injectable()
export class BigScreensService {
  constructor(
    @InjectRepository(BigScreenEntity) private readonly repo: Repository<BigScreenEntity>,
  ) {}

  private async allScreens(): Promise<BigScreen[]> {
    const rows = await this.repo.find({ order: { sort: 'ASC' } })
    return rows.map((row) => row.data)
  }

  private async findScreen(id: string): Promise<BigScreen> {
    const row = await this.repo.findOne({ where: { id } })
    if (!row) throw new BusinessException(CODE.SCREEN_ERROR, `大屏不存在：${id}`)
    return row.data
  }

  /** 当前编辑版本与 versions 中的状态/配置保持一致 */
  private syncProjection(screen: BigScreen, versionName: string): void {
    const target = screen.versions.find((v) => v.version === versionName)
    if (!target) return
    if (screen.version !== versionName) return
    const config = target.config ?? {}
    screen.published = target.published
    screen.enabled = target.enabled
    if (target.publishedAt) screen.publishedAt = target.publishedAt
    else delete screen.publishedAt
    for (const key of ['template', 'screenWidth', 'screenHeight', 'zones', 'headerZone', 'mapZone']) {
      if (config[key] !== undefined) screen[key] = clone(config[key])
    }
  }

  private normalizeScreen(input: unknown): BigScreen {
    if (!isRecord(input)) {
      throw new BusinessException(CODE.SCREEN_ERROR, '大屏配置格式不正确')
    }
    const screen = clone(input)
    if (typeof screen.id !== 'string' || !screen.id) {
      screen.id = `screen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }
    if (typeof screen.name !== 'string') screen.name = '未命名大屏'
    if (!Array.isArray(screen.versions)) {
      screen.versions = [
        {
          version: typeof screen.version === 'string' ? screen.version : 'v1.0',
          config: {
            template: screen.template,
            screenWidth: screen.screenWidth,
            screenHeight: screen.screenHeight,
            zones: screen.zones,
            headerZone: screen.headerZone,
            mapZone: screen.mapZone,
          },
          published: screen.published === true,
          enabled: screen.enabled !== false,
          ...(typeof screen.publishedAt === 'string' ? { publishedAt: screen.publishedAt } : {}),
        },
      ]
    }
    let enabledFound = false
    screen.versions.forEach((v: Record<string, any>) => {
      if (!v.enabled) return
      if (enabledFound) v.enabled = false
      else enabledFound = true
    })
    this.syncProjection(screen, screen.version ?? screen.versions[0]?.version)
    return screen
  }

  async list(): Promise<BigScreen[]> {
    return clone(await this.allScreens())
  }

  /** 线上展示：仅返回存在已发布且启用版本的大屏，并把启用版本投影到扁平字段 */
  async display(): Promise<BigScreen[]> {
    const screens = await this.allScreens()
    const visible: BigScreen[] = []
    for (const screen of screens) {
      const target = Array.isArray(screen.versions)
        ? screen.versions.find((v) => v.published === true && v.enabled === true)
        : undefined
      if (!target) continue

      const result = clone(screen)
      result.version = target.version
      result.published = true
      result.enabled = true
      if (target.publishedAt) result.publishedAt = target.publishedAt
      else delete result.publishedAt
      const config = target.config ?? {}
      for (const key of ['template', 'screenWidth', 'screenHeight', 'zones', 'headerZone', 'mapZone']) {
        if (config[key] !== undefined) result[key] = clone(config[key])
      }
      visible.push(result)
    }
    return visible
  }

  async create(body: unknown): Promise<BigScreen> {
    const screen = this.normalizeScreen(body)
    if (await this.repo.findOne({ where: { id: screen.id } })) {
      throw new BusinessException(CODE.SCREEN_ERROR, `大屏已存在：${screen.id}`)
    }
    const maxSort = await this.repo.maximum('sort')
    await this.repo.save({
      id: screen.id,
      name: String(screen.name ?? '未命名大屏'),
      sort: (maxSort ?? 0) + 1,
      data: screen,
    })
    return clone(screen)
  }

  async replaceAll(body: unknown): Promise<BigScreen[]> {
    if (!Array.isArray(body)) {
      throw new BusinessException(CODE.SCREEN_ERROR, '大屏配置必须是数组')
    }
    const screens = body.map((item, index) => {
      const screen = this.normalizeScreen(item)
      return { id: screen.id, name: String(screen.name ?? '未命名大屏'), sort: index + 1, data: screen }
    })
    await this.repo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(BigScreenEntity)
      await repo.clear()
      if (screens.length) await repo.save(screens)
    })
    return clone(screens.map((s) => s.data))
  }

  async update(id: string, body: unknown): Promise<BigScreen> {
    const screen = this.normalizeScreen(body)
    screen.id = id
    const row = await this.repo.findOne({ where: { id } })
    if (!row) throw new BusinessException(CODE.SCREEN_ERROR, `大屏不存在：${id}`)
    row.name = String(screen.name ?? '未命名大屏')
    row.data = screen
    await this.repo.save(row)
    return clone(screen)
  }

  async delete(id: string): Promise<null> {
    await this.repo.delete({ id })
    return null
  }

  async publish(id: string, version: string): Promise<BigScreen> {
    const screen = await this.findScreen(id)
    const target = screen.versions?.find((v) => v.version === version)
    if (!target) {
      throw new BusinessException(CODE.SCREEN_ERROR, `版本 ${version} 不存在`)
    }
    target.published = true
    target.publishedAt = new Date().toISOString()
    screen.versions.forEach((v) => {
      v.enabled = v.version === version
    })
    this.syncProjection(screen, version)
    await this.saveData(screen)
    return clone(screen)
  }

  async enable(id: string, version: string): Promise<BigScreen> {
    const screen = await this.findScreen(id)
    const target = screen.versions?.find((v) => v.version === version)
    if (!target) {
      throw new BusinessException(CODE.SCREEN_ERROR, `版本 ${version} 不存在`)
    }
    if (!target.published) {
      throw new BusinessException(CODE.VERSION_NOT_PUBLISHED, `版本 ${version} 尚未发布，无法启用`)
    }
    screen.versions.forEach((v) => {
      v.enabled = v.version === version
    })
    this.syncProjection(screen, version)
    await this.saveData(screen)
    return clone(screen)
  }

  private async saveData(screen: BigScreen): Promise<void> {
    await this.repo.update(
      { id: screen.id },
      { name: String(screen.name ?? '未命名大屏'), data: screen },
    )
  }
}
