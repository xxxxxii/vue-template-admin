import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'
import type { Response } from 'express'

import { BusinessException } from './business.exception'
import type { ApiResult } from './types'

@Catch()
export class BusinessExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(BusinessExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>()

    let code: number
    let message: string

    if (exception instanceof BusinessException) {
      code = exception.code
      message = exception.message
    } else if (exception instanceof HttpException) {
      const body = exception.getResponse()
      code = exception.getStatus()
      message =
        typeof body === 'string'
          ? body
          : ((body as Record<string, unknown>).message as string) || exception.message
    } else {
      this.logger.error(exception)
      code = HttpStatus.INTERNAL_SERVER_ERROR
      message = '服务器内部错误'
    }

    // 前端拦截器对 2xx 响应按 code 解包，业务错误统一走 code 字段
    response.status(HttpStatus.OK).json({ code, message, data: null } satisfies ApiResult<null>)
  }
}
