import { createConnection } from 'mysql2/promise'

import { env } from '../env'

export interface DbConfig {
  host: string
  port: number
  user: string
  password: string
  database: string
}

export function getDbConfig(): DbConfig {
  return {
    host: env('DB_HOST', '127.0.0.1'),
    port: Number(env('DB_PORT', '3306')),
    user: env('DB_USER', 'root'),
    password: env('DB_PASSWORD', ''),
    database: env('DB_NAME', 'vue_template'),
  }
}

/** 启动时自动创建数据库（若不存在），表结构由 TypeORM synchronize 创建 */
export async function ensureDatabase(): Promise<void> {
  const { host, port, user, password, database } = getDbConfig()
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error(`非法的数据库名：${database}（仅允许字母、数字、下划线）`)
  }

  const connection = await createConnection({ host, port, user, password, connectTimeout: 5000 })
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
  } finally {
    await connection.end()
  }
}
