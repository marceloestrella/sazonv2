import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  runnerCollectSchema,
  type RunnerCollectDto,
  type SessionUser,
} from '@nodedr-restaurant/types';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BranchAccessService } from '../../common/services/branch-access.service';
import { RunnerService } from './runner.service';

// Floor staff app (apps/runner). Works with the session cookie or with the
// bearer token from POST /auth/token. The built-in Waiter role holds every
// permission used here (tables.view, orders.edit, bills.print).
@ApiTags('runner')
@Controller('v1/runner')
export class RunnerController {
  constructor(
    private readonly runner: RunnerService,
    private readonly branchAccess: BranchAccessService,
  ) {}

  @Auth('tables.view')
  @Get('queue')
  async queue(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.runner.queue(branchId);
  }

  @Auth('tables.view', 'orders.edit')
  @Post('kots/:id/served')
  async served(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.runner.served(branchId, id, user.id);
  }

  @Auth('tables.view', 'orders.edit')
  @Post('requests/:id/resolve')
  async resolve(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.runner.resolve(branchId, id);
  }

  @Auth('tables.view', 'bills.print')
  @Post('requests/:id/collect')
  async collect(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(runnerCollectSchema)) body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const dto = body as RunnerCollectDto;
    return this.runner.collect(
      branchId,
      id,
      user.id,
      dto.version,
      dto.tendered,
    );
  }

  @Auth('tables.view')
  @Get('tables')
  async tables(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.runner.tablesOf(branchId);
  }

  @Auth('tables.view')
  @Get('tables/:id')
  async table(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.runner.tableDetail(branchId, id);
  }
}
