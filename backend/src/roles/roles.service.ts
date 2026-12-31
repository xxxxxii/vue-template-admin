import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'

import { BusinessException, CODE } from '../common/business.exception'
import type { PageQuery, PageResult, RoleItem } from '../common/types'
import { RoleEntity } from '../database/entities/role.entity'

const today = () => new Date().toISOString().slice(0, 10)
const toInt = (value: unknown, fallback: number): number => {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(RoleEntity) private readonly repo: Repository<RoleEntity>,
  ) {}

  async list(query: PageQuery): Promise<PageResult<RoleItem>> {
    const page = Math.max(1, toInt(query.page, 1))
    const pageSize = Math.max(1, toInt(query.pageSize, 10))
    const keyword = (query.keyword ?? '').trim()
    const status = query.status === '' || query.status === undefined ? '' : Number(query.status)

    const qb = this.repo.createQueryBuilder('r')
    if (keyword) {
      qb.andWhere('(r.name LIKE :kw OR r.code LIKE :kw)', { kw: `%${keyword}%` })
    }
    if (status !== '' && Number.isFinite(status)) {
      qb.andWhere('r.status = :status', { status })
    }

    const [list, total] = await qb
      .orderBy('r.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount()
    return { list, total }
  }

  async create(body: Partial<RoleItem>): Promise<RoleItem> {
    let code = body.code || `role_${(await this.repo.count()) + 1}`
    if (await this.repo.findOne({ where: { code } })) {
      if (body.code) {
        throw new BusinessException(CODE.DUPLICATE_CODE, `角色编码「${code}」已存在`)
      }
      code = `${code}_${Date.now()}`
    }

    const entity = this.repo.create({
      name: body.name || '新角色',
      code,
      description: body.description || '',
      status: body.status ?? 1,
      menuIds: body.menuIds ?? [],
      createdAt: today(),
    })
    return this.repo.save(entity)
  }

  async update(id: number, body: Partial<RoleItem>): Promise<RoleItem> {
    const current = await this.repo.findOne({ where: { id } })
    if (!current) throw new BusinessException(404, '角色不存在')

    if (body.code && body.code !== current.code) {
      const dup = await this.repo.findOne({ where: { code: body.code } })
      if (dup && dup.id !== id) {
        throw new BusinessException(CODE.DUPLICATE_CODE, `角色编码「${body.code}」已存在`)
      }
    }

    if (body.name !== undefined) current.name = body.name
    if (body.code !== undefined) current.code = body.code
    if (body.description !== undefined) current.description = body.description
    if (body.status !== undefined) current.status = body.status
    current.menuIds = body.menuIds ?? current.menuIds
    return this.repo.save(current)
  }

  async delete(id: number): Promise<null> {
    await this.repo.delete({ id })
    return null
  }
}
