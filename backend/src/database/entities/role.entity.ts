import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm'

import type { RoleItem } from '../../common/types'

@Entity('sys_role')
export class RoleEntity implements RoleItem {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ length: 100 })
  name: string

  @Column({ length: 100, unique: true })
  code: string

  @Column({ length: 255, default: '' })
  description: string

  @Column({ type: 'tinyint', default: 1 })
  status: number

  @Column({ type: 'json' })
  menuIds: number[]

  @Column({ length: 10 })
  createdAt: string
}
