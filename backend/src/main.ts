import 'reflect-metadata'

import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'

import { AppModule } from './app.module'
import { ApiResponseInterceptor } from './common/api-response.interceptor'
import { BusinessExceptionFilter } from './common/business-exception.filter'
import { ensureDatabase, getDbConfig } from './database/db.config'

async function bootstrap() {
  const db = getDbConfig()
  try {
    await ensureDatabase()
  } catch (error) {
    Logger.error(
      `连接 MySQL 失败（${db.user}@${db.host}:${db.port}）：${(error as Error).message}`,
      undefined,
      'Bootstrap',
    )
    Logger.error('请检查 backend/.env 中的 DB_HOST / DB_PORT / DB_USER / DB_PASSWORD 配置', undefined, 'Bootstrap')
    process.exit(1)
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false })
  // 大屏配置整体保存时请求体可达数百 KB，放宽 JSON 体积限制
  app.useBodyParser('json', { limit: '10mb' })
  app.useBodyParser('urlencoded', { extended: true, limit: '10mb' })

  app.setGlobalPrefix('api')
  app.enableCors({ origin: true })
  app.useGlobalInterceptors(new ApiResponseInterceptor())
  app.useGlobalFilters(new BusinessExceptionFilter())

  const port = Number(process.env.PORT ?? 3000)
  await app.listen(port, '0.0.0.0')
  Logger.log(`NestJS backend listening on http://localhost:${port}/api (MySQL: ${db.database})`, 'Bootstrap')
}

void bootstrap()
