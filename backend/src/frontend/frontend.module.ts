import { Module } from '@nestjs/common'

import { FrontendReaderService } from './frontend-reader.service'

@Module({
  providers: [FrontendReaderService],
  exports: [FrontendReaderService],
})
export class FrontendModule {}
