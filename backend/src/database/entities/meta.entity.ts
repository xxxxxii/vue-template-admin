import { Column, Entity, PrimaryColumn } from 'typeorm'

@Entity('sys_meta')
export class MetaEntity {
  @PrimaryColumn({ length: 64 })
  metaKey: string

  @Column({ length: 255 })
  value: string
}
