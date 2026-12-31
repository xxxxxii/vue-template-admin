import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'

import { BusinessException, CODE } from '../common/business.exception'
import type { MenuItem, MenuType } from '../common/types'
import { MenuEntity } from '../database/entities/menu.entity'

export interface MenuQuery {
  keyword?: string
  status?: number | string
}

@Injectable()
export class MenusService {
  constructor(
    @InjectRepository(MenuEntity) private readonly repo: Repository<MenuEntity>,
  ) {}

  /** 平铺 -> 树，按 sort 排序 */
  private buildTree(list: MenuItem[]): MenuItem[] {
    const nodes = list.map((m) => ({ ...m }))
    const ids = new Set(nodes.map((n) => n.id))
    const roots: MenuItem[] = []

    nodes.forEach((node) => {
      if (node.parentId && ids.has(node.parentId)) {
        const parent = nodes.find((n) => n.id === node.parentId)!
        parent.children = parent.children ?? []
        parent.children.push(node)
      } else {
        roots.push(node)
      }
    })

    const sortTree = (arr: MenuItem[]) => {
      arr.sort((a, b) => a.sort - b.sort)
      arr.forEach((n) => n.children && sortTree(n.children))
    }
    sortTree(roots)
    return roots
  }

  /** 命中节点或存在命中子级时保留父级链 */
  private filterTree(nodes: MenuItem[], keyword: string, status: string): MenuItem[] {
    const result: MenuItem[] = []
    nodes.forEach((node) => {
      const children = this.filterTree(node.children ?? [], keyword, status)
      const matchKeyword =
        !keyword ||
        node.title.includes(keyword) ||
        node.path.includes(keyword) ||
        node.permission.includes(keyword)
      const matchStatus = status === '' || String(node.status) === status
      if ((matchKeyword && matchStatus) || children.length) {
        const item: MenuItem = { ...node }
        if (children.length) item.children = children
        else delete item.children
        result.push(item)
      }
    })
    return result
  }

  private isDescendant(menus: MenuItem[], id: number, candidateId: number): boolean {
    const children = menus.filter((m) => m.parentId === id)
    return children.some((c) => c.id === candidateId || this.isDescendant(menus, c.id, candidateId))
  }

  /** 按钮节点及父子关系校验，错误码 1006 */
  private validateButton(
    menus: MenuItem[],
    id: number,
    parentId: number,
    type: MenuType,
    permission: string,
  ): void {
    const parent = menus.find((m) => m.id === parentId)
    if (parent?.type === 'button') {
      throw new BusinessException(CODE.INVALID_BUTTON, '按钮权限下不能再添加子级')
    }
    if (type !== 'button') return
    if (!parentId) {
      throw new BusinessException(CODE.INVALID_BUTTON, '按钮权限必须挂在某个菜单下')
    }
    if (!permission) {
      throw new BusinessException(CODE.INVALID_BUTTON, '按钮类型必须填写权限标识')
    }
    if (menus.some((m) => m.parentId === id)) {
      throw new BusinessException(CODE.INVALID_BUTTON, '按钮类型不能有子级，请先删除其子菜单')
    }
  }

  private validateUnique(
    menus: MenuItem[],
    permission: string,
    path: string,
    excludeId: number,
  ): void {
    if (permission && menus.some((m) => m.permission === permission && m.id !== excludeId)) {
      throw new BusinessException(
        CODE.DUPLICATE_PERMISSION,
        `权限标识「${permission}」已存在`,
      )
    }
    if (path && menus.some((m) => m.path === path && m.id !== excludeId)) {
      throw new BusinessException(CODE.DUPLICATE_PATH, `路由地址「${path}」已存在`)
    }
  }

  async tree(query: MenuQuery): Promise<MenuItem[]> {
    const keyword = (query.keyword ?? '').trim()
    const status = query.status === undefined || query.status === '' ? '' : String(query.status)
    const menus = await this.repo.find()
    return this.filterTree(this.buildTree(menus), keyword, status)
  }

  async create(body: Partial<MenuItem>): Promise<MenuItem> {
    const menus = await this.repo.find()
    const type: MenuType = body.type ?? 'menu'
    const parentId = body.parentId ?? 0
    const path = type === 'button' ? '' : (body.path ?? '')
    const permission = body.permission ?? ''

    this.validateButton(menus, -1, parentId, type, permission)
    this.validateUnique(menus, permission, path, -1)

    const maxId = menus.reduce((max, m) => Math.max(max, m.id), 999)
    const entity = this.repo.create({
      id: maxId + 1,
      parentId,
      title: body.title || '新菜单',
      path,
      icon: type === 'button' ? '' : (body.icon ?? ''),
      permission,
      type,
      sort: body.sort ?? 1,
      status: body.status ?? 1,
    })
    return this.repo.save(entity)
  }

  async update(id: number, body: Partial<MenuItem>): Promise<MenuItem> {
    const menus = await this.repo.find()
    const current = menus.find((m) => m.id === id)
    if (!current) throw new BusinessException(404, '菜单不存在')

    if (body.parentId === id) {
      throw new BusinessException(CODE.INVALID_PARENT, '上级菜单不能选择自己')
    }
    if (body.parentId && this.isDescendant(menus, id, body.parentId)) {
      throw new BusinessException(CODE.INVALID_PARENT, '上级菜单不能选择自己的子级')
    }

    const type: MenuType = body.type ?? current.type
    const parentId = body.parentId ?? current.parentId
    const permission = body.permission ?? current.permission
    const path = type === 'button' ? '' : (body.path ?? current.path)

    this.validateButton(menus, id, parentId, type, permission)
    this.validateUnique(menus, permission, path, id)

    const updated: MenuItem = {
      ...current,
      ...body,
      id,
      parentId,
      type,
      permission,
      path,
      icon: type === 'button' ? '' : (body.icon ?? current.icon),
    }
    delete updated.children
    return this.repo.save(updated as MenuEntity)
  }

  async delete(id: number): Promise<null> {
    const childCount = await this.repo.count({ where: { parentId: id } })
    if (childCount > 0) {
      throw new BusinessException(CODE.HAS_CHILDREN, '请先删除该菜单下的子菜单')
    }
    await this.repo.delete({ id })
    return null
  }
}
