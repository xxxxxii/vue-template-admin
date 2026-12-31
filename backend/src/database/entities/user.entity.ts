import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm'

import type { UserItem } from '../../common/types'

@Entity('sys_user')
export class UserEntity implements UserItem {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ length: 100, unique: true })
  username: string

  @Column({ length: 255 })
  password: string

  @Column({ length: 100 })
  name: string

  @Column({ length: 150, default: '' })
  email: string

  @Column({ type: 'json' })
  roles: string[]

  @Column({ type: 'tinyint', default: 1 })
  status: number

  @Column({ length: 10 })
  createdAt: string
}
