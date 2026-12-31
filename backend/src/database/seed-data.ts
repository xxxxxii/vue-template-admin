import type { BigScreen, MenuItem, RoleItem, UserItem } from '../common/types'
import type { FrontendReaderService } from '../frontend/frontend-reader.service'

export const DEFAULT_PASSWORD = '123456'

export interface SeedData {
  menus: MenuItem[]
  roles: RoleItem[]
  users: UserItem[]
  screens: BigScreen[]
}

/** 基础菜单种子，与 vue-template/src/mock/menu.ts 对齐；文档菜单由前端 docs 目录动态生成 */
const BASE_MENUS: MenuItem[] = [
  { id: 1, parentId: 0, title: '首页', path: '/dashboard', icon: 'HomeFilled', permission: 'dashboard', type: 'menu', sort: 1, status: 1 },
  { id: 2, parentId: 0, title: '系统管理', path: '/system', icon: 'Setting', permission: '', type: 'catalog', sort: 2, status: 1 },
  { id: 21, parentId: 2, title: '用户管理', path: '/system/user', icon: 'UserFilled', permission: 'system:user', type: 'menu', sort: 1, status: 1 },
  { id: 211, parentId: 21, title: '新增用户', path: '', icon: '', permission: 'system:user:create', type: 'button', sort: 1, status: 1 },
  { id: 212, parentId: 21, title: '编辑用户', path: '', icon: '', permission: 'system:user:update', type: 'button', sort: 2, status: 1 },
  { id: 213, parentId: 21, title: '删除用户', path: '', icon: '', permission: 'system:user:delete', type: 'button', sort: 3, status: 1 },
  { id: 214, parentId: 21, title: '分配角色', path: '', icon: '', permission: 'system:user:assign', type: 'button', sort: 4, status: 1 },
  { id: 22, parentId: 2, title: '角色管理', path: '/system/role', icon: 'Avatar', permission: 'system:role', type: 'menu', sort: 2, status: 1 },
  { id: 221, parentId: 22, title: '新增角色', path: '', icon: '', permission: 'system:role:create', type: 'button', sort: 1, status: 1 },
  { id: 222, parentId: 22, title: '编辑角色', path: '', icon: '', permission: 'system:role:update', type: 'button', sort: 2, status: 1 },
  { id: 223, parentId: 22, title: '删除角色', path: '', icon: '', permission: 'system:role:delete', type: 'button', sort: 3, status: 1 },
  { id: 224, parentId: 22, title: '分配权限', path: '', icon: '', permission: 'system:role:assign', type: 'button', sort: 4, status: 1 },
  { id: 23, parentId: 2, title: '菜单管理', path: '/system/menu', icon: 'Menu', permission: 'system:menu', type: 'menu', sort: 3, status: 1 },
  { id: 231, parentId: 23, title: '新增菜单', path: '', icon: '', permission: 'system:menu:create', type: 'button', sort: 1, status: 1 },
  { id: 232, parentId: 23, title: '编辑菜单', path: '', icon: '', permission: 'system:menu:update', type: 'button', sort: 2, status: 1 },
  { id: 233, parentId: 23, title: '删除菜单', path: '', icon: '', permission: 'system:menu:delete', type: 'button', sort: 3, status: 1 },
  { id: 10, parentId: 0, title: '大屏管理', path: '/big-screen', icon: 'DataBoard', permission: '', type: 'catalog', sort: 5, status: 1 },
  { id: 101, parentId: 10, title: '大屏配置', path: '/big-screen/config', icon: 'Setting', permission: 'big-screen:config', type: 'menu', sort: 1, status: 1 },
  { id: 102, parentId: 10, title: '大屏展示', path: '/big-screen-display', icon: 'Monitor', permission: 'big-screen:display', type: 'menu', sort: 2, status: 1 },
  { id: 3, parentId: 0, title: '嵌套菜单', path: '/nested', icon: 'Grid', permission: '', type: 'catalog', sort: 3, status: 1 },
  { id: 31, parentId: 3, title: '菜单 1', path: '/nested/menu1', icon: '', permission: '', type: 'catalog', sort: 1, status: 1 },
  { id: 311, parentId: 31, title: '菜单 1-1', path: '/nested/menu1/menu1-1', icon: '', permission: 'nested:menu1:1', type: 'menu', sort: 1, status: 1 },
  { id: 312, parentId: 31, title: '菜单 1-2', path: '/nested/menu1/menu1-2', icon: '', permission: 'nested:menu1:2', type: 'menu', sort: 2, status: 1 },
  { id: 32, parentId: 3, title: '菜单 2', path: '/nested/menu2', icon: '', permission: 'nested:menu2', type: 'menu', sort: 2, status: 1 },
  { id: 4, parentId: 0, title: '组件封装', path: '/pro-demo', icon: 'Box', permission: 'demo:pro', type: 'menu', sort: 4, status: 1 },
  { id: 7, parentId: 0, title: '关于', path: '/about', icon: 'InfoFilled', permission: 'about', type: 'menu', sort: 7, status: 1 },
  { id: 8, parentId: 0, title: '通用组件', path: '/common-components', icon: 'Operation', permission: 'demo:common', type: 'menu', sort: 8, status: 1 },
  { id: 9, parentId: 0, title: '文档中心', path: '/docs', icon: 'Document', permission: '', type: 'catalog', sort: 9, status: 1 },
]

const USER_SEED: UserItem[] = [
  { id: 1, username: 'zhangsan', password: DEFAULT_PASSWORD, name: '张三', email: 'zhangsan@example.com', roles: ['管理员'], status: 1, createdAt: '2024-05-01' },
  { id: 2, username: 'lisi', password: DEFAULT_PASSWORD, name: '李四', email: 'lisi@example.com', roles: ['编辑', '访客'], status: 1, createdAt: '2024-05-03' },
  { id: 3, username: 'wangwu', password: DEFAULT_PASSWORD, name: '王五', email: 'wangwu@example.com', roles: ['访客'], status: 0, createdAt: '2024-05-06' },
  { id: 4, username: 'zhaoliu', password: DEFAULT_PASSWORD, name: '赵六', email: 'zhaoliu@example.com', roles: ['编辑'], status: 1, createdAt: '2024-05-08' },
  { id: 5, username: 'qianqi', password: DEFAULT_PASSWORD, name: '钱七', email: 'qianqi@example.com', roles: ['管理员', '审计员'], status: 1, createdAt: '2024-05-10' },
  { id: 6, username: 'sunba', password: DEFAULT_PASSWORD, name: '孙八', email: 'sunba@example.com', roles: ['访客'], status: 0, createdAt: '2024-05-12' },
  { id: 7, username: 'zhoujiu', password: DEFAULT_PASSWORD, name: '周九', email: 'zhoujiu@example.com', roles: ['编辑'], status: 1, createdAt: '2024-05-14' },
  { id: 8, username: 'wushi', password: DEFAULT_PASSWORD, name: '吴十', email: 'wushi@example.com', roles: ['访客'], status: 1, createdAt: '2024-05-16' },
  { id: 9, username: 'zheng11', password: DEFAULT_PASSWORD, name: '郑十一', email: 'zheng11@example.com', roles: ['管理员'], status: 1, createdAt: '2024-05-18' },
  { id: 10, username: 'wang12', password: DEFAULT_PASSWORD, name: '王十二', email: 'wang12@example.com', roles: ['编辑'], status: 0, createdAt: '2024-05-20' },
  { id: 11, username: 'feng13', password: DEFAULT_PASSWORD, name: '冯十三', email: 'feng13@example.com', roles: ['访客'], status: 1, createdAt: '2024-05-22' },
  { id: 12, username: 'chen14', password: DEFAULT_PASSWORD, name: '陈十四', email: 'chen14@example.com', roles: ['编辑'], status: 1, createdAt: '2024-05-24' },
  // 接口契约与 README 中的演示账号
  { id: 13, username: 'admin', password: DEFAULT_PASSWORD, name: '管理员', email: 'admin@example.com', roles: ['管理员'], status: 1, createdAt: '2024-04-01' },
]

export function createSeed(reader: FrontendReaderService): SeedData {
  const menus: MenuItem[] = [...BASE_MENUS, ...reader.readDocumentationMenus()]
  const allMenuIds = menus.map((m) => m.id)

  const roles: RoleItem[] = [
    { id: 1, name: '管理员', code: 'admin', description: '拥有系统全部权限', status: 1, menuIds: allMenuIds, createdAt: '2024-04-01' },
    { id: 2, name: '编辑', code: 'editor', description: '可维护用户数据与嵌套菜单，不可管理角色与菜单', status: 1, menuIds: [1, 21, 211, 212, 213, 214, 3, 31, 311, 312, 32], createdAt: '2024-04-03' },
    { id: 3, name: '访客', code: 'guest', description: '仅可查看首页', status: 1, menuIds: [1], createdAt: '2024-04-06' },
    { id: 4, name: '审计员', code: 'auditor', description: '仅可查看首页（示例）', status: 1, menuIds: [1], createdAt: '2024-04-09' },
    { id: 5, name: '运维', code: 'ops', description: '负责部署与监控（历史角色）', status: 0, menuIds: [1], createdAt: '2024-04-12' },
  ]

  return {
    menus,
    roles,
    users: USER_SEED.map((u) => ({ ...u })),
    screens: reader.readBigScreens(),
  }
}
