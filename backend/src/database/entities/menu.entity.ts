import { Column, Entity, PrimaryColumn } from 'typeorm'

import type { MenuItem, MenuType } from '../../common/types'

@Entity('sys_menu')
export class MenuEntity implements MenuItem {
  @PrimaryColumn({ type: 'int' })
  id: number

  @Column({ type: 'int', default: 0 })
  parentId: number

  @Column({ length: 100 })
  title: string

  @Column({ length: 255, default: '' })
  path: string

  @Column({ length: 100, default: '' })
  icon: string

  @Column({ length: 150, default: '' })
  permission: string

  @Column({ length: 20, default: 'menu' })
  type: MenuType

  @Column({ type: 'int', default: 1 })
  sort: number

  @Column({ type: 'tinyint', default: 1 })
  status: number
}
