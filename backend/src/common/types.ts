export interface ApiResult<T = unknown> {
  code: number
  message: string
  data: T
}

export interface PageQuery {
  page?: number | string
  pageSize?: number | string
  keyword?: string
  role?: string
  status?: number | string
}

export interface PageResult<T> {
  list: T[]
  total: number
}

export interface UserItem {
  id: number
  username: string
  password: string
  name: string
  email: string
  roles: string[]
  status: number
  createdAt: string
}

export interface RoleItem {
  id: number
  name: string
  code: string
  description: string
  status: number
  menuIds: number[]
  createdAt: string
}

export type MenuType = 'catalog' | 'menu' | 'button'

export interface MenuItem {
  id: number
  parentId: number
  title: string
  path: string
  icon: string
  permission: string
  type: MenuType
  sort: number
  status: number
  children?: MenuItem[]
}

export interface UserInfo {
  id: number
  username: string
  nickname: string
  avatar: string
  roles: string[]
}

export interface LoginResult {
  token: string
  userInfo: UserInfo
}

export type BigScreen = Record<string, any>

export const ok = <T>(data: T): ApiResult<T> => ({ code: 0, message: 'ok', data })
