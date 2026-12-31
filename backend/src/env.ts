import { existsSync } from 'node:fs'
import { join } from 'node:path'

// 加载 backend/.env（编译后 __dirname 为 dist/，源码运行同为二级目录）
const envFile = join(__dirname, '../.env')
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile)
  } catch {
    // 忽略格式异常的 .env，回退到进程环境变量
  }
}

export const env = (key: string, fallback = ''): string => process.env[key] ?? fallback
