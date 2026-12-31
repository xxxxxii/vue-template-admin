import type { MenuItem } from '@/api/types'
import { usePermissionStore } from '@/stores/permission'

/**
 * 递归过滤后端菜单树，用于生成侧边导航：
 * 1. 仅保留启用节点，过滤按钮权限
 * 2. permission 非空但当前用户无该权限时隐藏
 * 3. 目录下所有子菜单都不可见时整组隐藏；叶子菜单必须有路由地址
 */
export function filterMenusByPermission(menus: MenuItem[]): MenuItem[] {
  const permissionStore = usePermissionStore()
  const result: MenuItem[] = []

  menus.forEach((menu) => {
    if (menu.status !== 1 || menu.type === 'button') return
    if (menu.permission && !permissionStore.hasPermission(menu.permission)) return

    const children = filterMenusByPermission(menu.children ?? [])
    if (menu.type === 'catalog' && menu.children?.length && !children.length) return
    if (!children.length && !menu.path) return

    result.push({
      ...menu,
      children: children.length ? children : undefined,
    })
  })

  return result
}
