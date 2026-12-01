import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { dinerJoinSchema } from '@nodedr-restaurant/types';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DinerService } from './diner.service';

// Guest table app (apps/diner). Deliberately unauthenticated, like the QR
// menu: a guest has no account. Everything is reached only through the
// table's opaque, rotatable qrToken, never a guessable id. Actions that
// change anything (cart, rounds, calls, bills) go over the /diner socket.
@ApiTags('diner')
@Controller('v1/diner/:qrToken')
export class DinerController {
  constructor(private readonly diner: DinerService) {}

  @Get()
  table(@Param('qrToken') qrToken: string) {
    return this.diner.getTable(qrToken);
  }

  @Get('wifi')
  wifi(@Param('qrToken') qrToken: string) {
    return this.diner.getWifi(qrToken);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('menu')
  menu(@Param('qrToken') qrToken: string) {
    return this.diner.getMenu(qrToken);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('join')
  join(
    @Param('qrToken') qrToken: string,
    @Body(new ZodValidationPipe(dinerJoinSchema)) body: unknown,
  ) {
    return this.diner.join(qrToken, body as never);
  }

  @Get('session')
  session(@Param('qrToken') qrToken: string) {
    return this.diner.sessionState(qrToken);
  }

  @Get('orders')
  orders(@Param('qrToken') qrToken: string) {
    return this.diner.rounds(qrToken);
  }

  @Get('order-tracking')
  tracking(@Param('qrToken') qrToken: string) {
    return this.diner.tracking(qrToken);
  }

  @Get('service-requests')
  serviceRequests(@Param('qrToken') qrToken: string) {
    return this.diner.serviceRequests(qrToken);
  }
}
