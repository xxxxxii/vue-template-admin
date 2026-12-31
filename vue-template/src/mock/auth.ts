import type { ApiResult } from '@/utils/request'
import type { LoginResult, UserInfo, UserItem } from '@/api/types'

import { getPermissionsByRoles, getRoleCodesByNames } from './role'
import { getAllUsers } from './user'
import { withMockDelay } from './utils'

const ok = <T>(data: T): ApiResult<T> => ({ code: 0, message: 'ok', data })

/** 把用户管理中的用户转换为登录用户信息（角色名 → 角色编码，实时反映最新分配） */
function toUserInfo(user: UserItem): UserInfo {
  return {
    id: user.id,
    username: user.username,
    nickname: user.name,
    avatar: '',
    roles: getRoleCodesByNames(user.roles),
  }
}

/** 从 Authorization 头解析当前登录用户（token 形如 mock-token-<username>-<ts>） */
function resolveUser(request: Request): UserInfo | null {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const username = /^mock-token-(.+)-\d+$/.exec(token)?.[1]
  if (!username) return null
  const user = getAllUsers().find((u) => u.username === username && u.status === 1)
  return user ? toUserInfo(user) : null
}

export async function handleAuthMock(request: Request): Promise<ApiResult | null> {
  const { pathname } = new URL(request.url)

  if (request.method === 'POST' && pathname.endsWith('/auth/login')) {
    const { username, password } = (await request.json()) as {
      username: string
      password: string
    }
    const user = getAllUsers().find((u) => u.username === username && u.password === password)
    if (!user) {
      return withMockDelay({ code: 1001, message: '用户名或密码错误', data: null })
    }
    if (user.status !== 1) {
      return withMockDelay({ code: 1003, message: '该账号已被禁用，请联系管理员', data: null })
    }
    const result: LoginResult = {
      token: `mock-token-${user.username}-${Date.now()}`,
      userInfo: toUserInfo(user),
    }
    return withMockDelay(ok(result))
  }

  if (request.method === 'GET' && pathname.endsWith('/auth/user-info')) {
    const user = resolveUser(request)
    if (!user) {
      return withMockDelay({ code: 401, message: '登录状态无效，请重新登录', data: null })
    }
    return withMockDelay(ok(user))
  }

  if (request.method === 'GET' && pathname.endsWith('/auth/permissions')) {
    const user = resolveUser(request)
    if (!user) {
      return withMockDelay({ code: 401, message: '登录状态无效，请重新登录', data: null })
    }
    return withMockDelay(ok(getPermissionsByRoles(user.roles)))
  }

  if (request.method === 'POST' && pathname.endsWith('/auth/logout')) {
    return withMockDelay(ok(null))
  }

  return null
}
