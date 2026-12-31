import { Column, Entity, PrimaryColumn } from 'typeorm'

import type { BigScreen } from '../../common/types'

@Entity('sys_big_screen')
export class BigScreenEntity {
  @PrimaryColumn({ length: 191 })
  id: string

  @Column({ length: 191 })
  name: string

  @Column({ type: 'int', default: 0 })
  sort: number

  @Column({ type: 'json' })
  data: BigScreen
}
