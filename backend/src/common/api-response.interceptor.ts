import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Observable, map } from 'rxjs'

import { ok, type ApiResult } from './types'

@Injectable()
export class ApiResponseInterceptor<T> implements NestInterceptor<T, ApiResult<T>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResult<T>> {
    return next.handle().pipe(
      map((data) =>
        data && typeof data === 'object' && 'code' in data && 'message' in data && 'data' in data
          ? (data as unknown as ApiResult<T>)
          : ok(data),
      ),
    )
  }
}
