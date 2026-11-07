import { Module } from '@nestjs/common';
import { BranchAccessService } from '../../common/services/branch-access.service';
import { DinerModule } from '../diner/diner.module';
import { OrdersModule } from '../orders/orders.module';
import { TablesModule } from '../tables/tables.module';
import { RunnerController } from './runner.controller';
import { RunnerService } from './runner.service';

// Floor staff app (apps/runner): ready food, waiter calls, bills, tables.
@Module({
  imports: [OrdersModule, TablesModule, DinerModule],
  controllers: [RunnerController],
  providers: [RunnerService, BranchAccessService],
})
export class RunnerModule {}
