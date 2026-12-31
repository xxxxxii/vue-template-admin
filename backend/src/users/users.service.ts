import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'

import { BusinessException, CODE } from '../common/business.exception'
import type { PageQuery, PageResult, UserItem } from '../common/types'
import { UserEntity } from '../database/entities/user.entity'
import { DEFAULT_PASSWORD } from '../database/seed-data'

const today = () => new Date().toISOString().slice(0, 10)
const toInt = (value: unknown, fallback: number): number => {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity) private readonly repo: Repository<UserEntity>,
  ) {}

  async list(query: PageQuery): Promise<PageResult<UserItem>> {
    const page = Math.max(1, toInt(query.page, 1))
    const pageSize = Math.max(1, toInt(query.pageSize, 10))
    const keyword = (query.keyword ?? '').trim()
    const role = query.role ?? ''
    const status = query.status === '' || query.status === undefined ? '' : Number(query.status)

    const qb = this.repo.createQueryBuilder('u')
    if (keyword) {
      qb.andWhere('(u.name LIKE :kw OR u.email LIKE :kw OR u.username LIKE :kw)', {
        kw: `%${keyword}%`,
      })
    }
    if (role) {
      qb.andWhere('JSON_CONTAINS(u.roles, JSON_QUOTE(:role))', { role })
    }
    if (status !== '' && Number.isFinite(status)) {
      qb.andWhere('u.status = :status', { status })
    }

    const [list, total] = await qb
      .orderBy('u.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount()
    return { list, total }
  }

  async create(body: Partial<UserItem>): Promise<UserItem> {
    let username = body.username?.trim() || `user_${(await this.repo.count()) + 1}`
    if (await this.repo.findOne({ where: { username } })) {
      if (body.username?.trim()) {
        throw new BusinessException(CODE.DUPLICATE_CODE, `登录名「${username}」已存在`)
      }
      username = `${username}_${Date.now()}`
    }

    const entity = this.repo.create({
      username,
      password: body.password?.trim() || DEFAULT_PASSWORD,
      name: body.name || '新用户',
      email: body.email || '',
      roles: body.roles?.length ? body.roles : ['访客'],
      status: body.status ?? 1,
      createdAt: today(),
    })
    return this.repo.save(entity)
  }

  async update(id: number, body: Partial<UserItem>): Promise<UserItem> {
    const current = await this.repo.findOne({ where: { id } })
    if (!current) throw new BusinessException(404, '用户不存在')

    const username = body.username?.trim()
    if (username && username !== current.username) {
      const dup = await this.repo.findOne({ where: { username } })
      if (dup && dup.id !== id) {
        throw new BusinessException(CODE.DUPLICATE_CODE, `登录名「${username}」已存在`)
      }
    }

    current.username = username ?? current.username
    current.password = body.password?.trim() || current.password
    current.roles = body.roles ?? current.roles
    if (body.name !== undefined) current.name = body.name
    if (body.email !== undefined) current.email = body.email
    if (body.status !== undefined) current.status = body.status
    return this.repo.save(current)
  }

  async delete(id: number): Promise<null> {
    await this.repo.delete({ id })
    return null
  }
}
