import { fetchApiData, request, type RequestOptions } from '@/utils/request'
import { createApiQueryKey } from '@/query/client'

import type { MenuItem, MenuQuery } from './types'

/** 菜单树（不分页，支持关键词 / 状态过滤） */
export function getMenuTree(params?: MenuQuery, options?: RequestOptions) {
  return request<MenuItem[]>({
    url: '/menus',
    method: 'get',
    params,
  }, options)
}

/** 导航菜单查询配置：与 getMenuTree() 共用缓存 key，菜单增删改后自动失效重取 */
export function getMenuTreeQueryOptions() {
  return {
    queryKey: createApiQueryKey('/menus', undefined),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchApiData<MenuItem[]>({ url: '/menus', method: 'get', signal }),
  }
}

/** 新增菜单 */
export function createMenu(data: Partial<MenuItem>) {
  return request<MenuItem>({
    url: '/menus',
    method: 'post',
    data,
  })
}

/** 更新菜单 */
export function updateMenu(id: number, data: Partial<MenuItem>) {
  return request<MenuItem>({
    url: `/menus/${id}`,
    method: 'put',
    data,
  })
}

/** 删除菜单（存在子级时后端拒绝） */
export function deleteMenu(id: number) {
  return request<void>({
    url: `/menus/${id}`,
    method: 'delete',
  })
}
