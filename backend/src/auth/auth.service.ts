import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { In, Repository } from 'typeorm'

import { BusinessException, CODE } from '../common/business.exception'
import type { LoginResult, UserInfo } from '../common/types'
import { MenuEntity } from '../database/entities/menu.entity'
import { RoleEntity } from '../database/entities/role.entity'
import { UserEntity } from '../database/entities/user.entity'
import { env } from '../env'

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

const secret = (): string => env('AUTH_SECRET', 'vue-template-nestjs-dev-secret')
const sign = (payload: string): string =>
  createHmac('sha256', secret()).update(payload).digest('base64url')

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    @InjectRepository(RoleEntity) private readonly roles: Repository<RoleEntity>,
    @InjectRepository(MenuEntity) private readonly menus: Repository<MenuEntity>,
  ) {}

  /** 角色名称 → 角色编码（忽略已停用角色），与前端 mock 行为一致 */
  async getRoleCodesByNames(names: string[]): Promise<string[]> {
    if (!names.length) return []
    const rows = await this.roles.find({ where: { name: In(names), status: 1 } })
    return rows.map((r) => r.code)
  }

  async toUserInfo(user: UserEntity): Promise<UserInfo> {
    return {
      id: user.id,
      username: user.username,
      nickname: user.name,
      avatar: '',
      roles: await this.getRoleCodesByNames(user.roles ?? []),
    }
  }

  async login(username: string, password: string): Promise<LoginResult> {
    const user = await this.users.findOne({ where: { username, password } })
    if (!user) throw new BusinessException(CODE.BAD_CREDENTIALS, '用户名或密码错误')
    if (user.status !== 1) {
      throw new BusinessException(CODE.DUPLICATE_PATH, '该账号已被禁用，请联系管理员')
    }

    const payload = Buffer.from(
      JSON.stringify({ username: user.username, exp: Date.now() + TOKEN_TTL_MS }),
    ).toString('base64url')
    return {
      token: `nest-token-${payload}.${sign(payload)}`,
      userInfo: await this.toUserInfo(user),
    }
  }

  async verifyToken(token: string): Promise<UserInfo> {
    if (!token) throw new BusinessException(CODE.UNAUTHORIZED, '登录状态无效，请重新登录')

    const raw = token.startsWith('nest-token-') ? token.slice('nest-token-'.length) : ''
    const [payload, signature] = raw.split('.')
    if (!payload || !signature) {
      throw new BusinessException(CODE.UNAUTHORIZED, '登录状态无效，请重新登录')
    }

    const expected = Buffer.from(sign(payload))
    const actual = Buffer.from(signature)
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new BusinessException(CODE.UNAUTHORIZED, '登录状态无效，请重新登录')
    }

    let parsed: { username?: string; exp?: number }
    try {
      parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    } catch {
      throw new BusinessException(CODE.UNAUTHORIZED, '登录状态无效，请重新登录')
    }
    if (!parsed.username || !parsed.exp || parsed.exp < Date.now()) {
      throw new BusinessException(CODE.UNAUTHORIZED, '登录状态无效，请重新登录')
    }

    const user = await this.users.findOne({ where: { username: parsed.username, status: 1 } })
    if (!user) throw new BusinessException(CODE.UNAUTHORIZED, '登录状态无效，请重新登录')
    return this.toUserInfo(user)
  }

  /** 当前登录用户的权限码集合 */
  async getPermissions(userInfo: UserInfo): Promise<string[]> {
    if (userInfo.roles.includes('admin')) {
      const menus = await this.menus.find({ where: { status: 1 } })
      return menus.filter((m) => !!m.permission).map((m) => m.permission)
    }

    if (!userInfo.roles.length) return []
    const roles = await this.roles.find({ where: { code: In(userInfo.roles), status: 1 } })
    const ids = new Set<number>()
    roles.forEach((r) => (r.menuIds ?? []).forEach((id) => ids.add(id)))
    if (!ids.size) return []

    const menus = await this.menus.find({ where: { id: In([...ids]), status: 1 } })
    return menus.filter((m) => !!m.permission).map((m) => m.permission)
  }

  logout(): null {
    return null
  }
}
