import { Module } from '@nestjs/common';
import { NotificationsModule } from '../../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { DinerController } from './diner.controller';
import { DinerGateway } from './diner.gateway';
import { DinerRealtime } from './diner-realtime';
import { DinerService } from './diner.service';

// Guest table app (apps/diner): menu, guests, shared cart, rounds sent to the
// kitchen, waiter calls and bill requests for one table, addressed by its QR.
@Module({
  imports: [OrdersModule, NotificationsModule],
  controllers: [DinerController],
  providers: [DinerService, DinerRealtime, DinerGateway],
  exports: [DinerService],
})
export class DinerModule {}
