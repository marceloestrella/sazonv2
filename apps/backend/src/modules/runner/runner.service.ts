import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  DinerRoundItem,
  RunnerQueueItem,
  RunnerTable,
  RunnerTableDetail,
} from '@nodedr-restaurant/types';
import { PrismaService } from '../../prisma/prisma.service';
import { clockTime, round2 } from '../diner/diner-billing';
import { DinerService } from '../diner/diner.service';
import { OrdersService } from '../orders/orders.service';
import { TablesService } from '../tables/tables.service';
import { appError } from '../../common/errors/app-error';

const num = (d: Prisma.Decimal | number | null | undefined) =>
  d == null ? 0 : Number(d);

const kitchenLineSelect = {
  menuItemId: true,
  nameSnapshot: true,
  quantity: true,
  lineTotal: true,
  kitchenNote: true,
  dinerMeta: true,
  modifiers: { select: { nameSnapshot: true } },
} satisfies Prisma.OrderItemSelect;

type KitchenLine = Prisma.OrderItemGetPayload<{
  select: typeof kitchenLineSelect;
}>;

/**
 * Floor staff app (apps/runner): what is waiting to be taken to a table
 * (ready food, waiter calls, bill requests), the floor's tables, and actions
 * on them. Food tickets are the kitchen's own (KDS) tickets; delivering one
 * marks it served. Bills are charged through the normal checkout.
 */
@Injectable()
export class RunnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly tables: TablesService,
    private readonly diner: DinerService,
  ) {}

  async queue(branchId: string): Promise<RunnerQueueItem[]> {
    const now = Date.now();
    const [kots, requests] = await Promise.all([
      this.prisma.kot.findMany({
        where: {
          status: 'READY',
          order: { branchId, tableId: { not: null } },
        },
        orderBy: { readyAt: 'asc' },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              guestName: true,
              table: { include: { floor: { select: { name: true } } } },
            },
          },
          items: {
            where: { status: { not: 'CANCELLED' } },
            select: {
              orderItem: {
                select: { ...kitchenLineSelect, dinerRoundId: true },
              },
            },
          },
        },
      }),
      this.prisma.tableRequest.findMany({
        where: { branchId, resolvedAt: null },
        orderBy: { createdAt: 'asc' },
        include: { table: { include: { floor: { select: { name: true } } } } },
      }),
    ]);

    const items: RunnerQueueItem[] = [];
    for (const kot of kots) {
      const table = kot.order.table!;
      const readyAt = kot.readyAt ?? kot.createdAt;
      items.push({
        id: kot.id,
        kind: 'kitchen',
        status: 'ready',
        tableId: table.id,
        tableNumber: table.number,
        tableName: table.name ?? `Mesa ${table.number}`,
        floorName: table.floor.name,
        orderId: kot.order.id,
        orderNumber: kot.order.orderNumber,
        roundId: kot.items[0]?.orderItem.dinerRoundId ?? null,
        reason: `Ticket ${kot.ticketNumber}`,
        guestName: kot.order.guestName ?? '',
        createdAt: kot.createdAt.toISOString(),
        stageStartedAt: readyAt.toISOString(),
        waitSeconds: Math.max(0, Math.round((now - readyAt.getTime()) / 1000)),
        items: kot.items.map((i) =>
          kitchenLineToItem(i.orderItem, kot.order.guestName),
        ),
        bill: null,
      });
    }
    for (const request of requests) {
      items.push(await this.requestItem(request, now));
    }
    return items.sort((a, b) => b.waitSeconds - a.waitSeconds);
  }

  private async requestItem(
    request: Prisma.TableRequestGetPayload<{
      include: { table: { include: { floor: { select: { name: true } } } } };
    }>,
    now = Date.now(),
  ): Promise<RunnerQueueItem> {
    const isBill = request.type === 'BILL';
    return {
      id: request.id,
      kind: isBill ? 'bill' : 'call',
      status: request.resolvedAt ? 'resolved' : 'open',
      tableId: request.table.id,
      tableNumber: request.table.number,
      tableName: request.table.name ?? `Mesa ${request.table.number}`,
      floorName: request.table.floor.name,
      orderId: null,
      orderNumber: null,
      roundId: null,
      reason: request.reason ?? (isBill ? 'Cuenta' : 'Mesero'),
      guestName: request.guestName ?? '',
      createdAt: request.createdAt.toISOString(),
      stageStartedAt: request.createdAt.toISOString(),
      waitSeconds: Math.max(
        0,
        Math.round((now - request.createdAt.getTime()) / 1000),
      ),
      items: null,
      bill: isBill ? await this.diner.billForRequest(request) : null,
    };
  }

  /** Food taken to the table: the kitchen ticket becomes SERVED. */
  served(branchId: string, kotId: string, userId: string) {
    return this.orders.updateKotStatus(branchId, kotId, 'SERVED', userId);
  }

  /**
   * A waiter call (or a plain bill request with nothing to charge) handled.
   * A bill request with an amount must be charged with collect instead.
   */
  async resolve(branchId: string, requestId: string) {
    const request = await this.prisma.tableRequest.findFirst({
      where: { id: requestId, branchId },
    });
    if (!request)
      throw appError(
        NotFoundException,
        'RUNNER_REQUEST_NOT_FOUND',
        'Solicitud no encontrada',
      );
    if (request.type === 'BILL' && (await this.diner.billForRequest(request))) {
      throw new ConflictException({ code: 'collect_required' });
    }
    return this.tables.resolveRequest(branchId, requestId);
  }

  collect(
    branchId: string,
    requestId: string,
    userId: string,
    version: string,
    tendered?: number,
  ) {
    return this.diner.collect(branchId, requestId, userId, version, tendered);
  }

  // --- Tables -------------------------------------------------------------

  async tablesOf(branchId: string): Promise<RunnerTable[]> {
    const tables = await this.prisma.table.findMany({
      where: { floor: { branchId } },
      orderBy: [{ floor: { sortOrder: 'asc' } }, { number: 'asc' }],
      include: {
        floor: { select: { name: true } },
        orders: {
          where: { status: { in: ['OPEN', 'BILLED'] } },
          select: {
            id: true,
            orderNumber: true,
            totalAmount: true,
            payments: { select: { amount: true } },
          },
        },
        dinerSessions: {
          where: { status: 'ACTIVE' },
          select: { _count: { select: { guests: true } } },
        },
        _count: { select: { requests: { where: { resolvedAt: null } } } },
      },
    });
    return tables.map((t) => this.tableRow(t));
  }

  private tableRow(t: {
    id: string;
    number: string;
    name: string | null;
    floor: { name: string };
    orders: {
      id: string;
      orderNumber: string;
      totalAmount: Prisma.Decimal;
      payments: { amount: Prisma.Decimal }[];
    }[];
    dinerSessions: { _count: { guests: number } }[];
    _count: { requests: number };
  }): RunnerTable {
    const outstanding = round2(
      t.orders.reduce(
        (sum, o) =>
          sum +
          num(o.totalAmount) -
          o.payments.reduce((s, p) => s + num(p.amount), 0),
        0,
      ),
    );
    const guestCount = t.dinerSessions.reduce(
      (sum, s) => sum + s._count.guests,
      0,
    );
    return {
      tableId: t.id,
      tableNumber: t.number,
      tableName: t.name ?? `Mesa ${t.number}`,
      floorName: t.floor.name,
      status:
        t.orders.length > 0 ? 'consuming' : guestCount > 0 ? 'settled' : 'free',
      orderId: t.orders[0]?.id ?? null,
      orderNumber: t.orders.map((o) => o.orderNumber).join(', ') || null,
      outstanding,
      guestCount,
      openRequests: t._count.requests,
    };
  }

  async tableDetail(
    branchId: string,
    tableId: string,
  ): Promise<RunnerTableDetail> {
    const table = await this.prisma.table.findFirst({
      where: { id: tableId, floor: { branchId } },
      include: {
        floor: {
          select: {
            name: true,
            branch: {
              select: { restaurant: { select: { timezone: true } } },
            },
          },
        },
        orders: {
          where: { status: { in: ['OPEN', 'BILLED'] } },
          orderBy: { createdAt: 'asc' },
          include: {
            payments: true,
            items: {
              where: { status: { not: 'CANCELLED' } },
              select: kitchenLineSelect,
            },
          },
        },
        dinerSessions: {
          where: { status: 'ACTIVE' },
          include: { guests: { orderBy: { joinedAt: 'asc' } } },
        },
        requests: {
          where: { resolvedAt: null },
          orderBy: { createdAt: 'asc' },
          include: {
            table: { include: { floor: { select: { name: true } } } },
          },
        },
        _count: { select: { requests: { where: { resolvedAt: null } } } },
      },
    });
    if (!table)
      throw appError(
        NotFoundException,
        'RUNNER_TABLE_NOT_FOUND',
        'Mesa no encontrada',
      );
    const timeZone = table.floor.branch.restaurant.timezone;
    const row = this.tableRow({
      ...table,
      dinerSessions: table.dinerSessions.map((s) => ({
        _count: { guests: s.guests.length },
      })),
    });

    const total = round2(
      table.orders.reduce((sum, o) => sum + num(o.totalAmount), 0),
    );
    const payments = table.orders.flatMap((o) =>
      o.payments.map((p) => ({
        id: p.id,
        method: p.method,
        amount: num(p.amount),
        createdAt: p.createdAt.toISOString(),
        guestNames: o.guestName ? [o.guestName] : [],
      })),
    );
    const paid = round2(payments.reduce((sum, p) => sum + p.amount, 0));

    // One "round" per open order, so a runner sees each guest's tab.
    const rounds = table.orders.map((o, i) => ({
      id: i + 1,
      who: o.guestName ?? `Orden ${o.orderNumber}`,
      time: clockTime(o.createdAt, timeZone),
      items: o.items.map((item) => kitchenLineToItem(item, o.guestName)),
    }));

    const now = Date.now();
    const requests: RunnerQueueItem[] = [];
    for (const r of table.requests)
      requests.push(await this.requestItem(r, now));

    return {
      ...row,
      guests: table.dinerSessions.flatMap((s) =>
        s.guests.map((g) => ({ id: g.id, name: g.name, color: g.color })),
      ),
      rounds,
      payments,
      requests,
      total,
      paid,
    };
  }
}

/** A kitchen line as the runner shows it, guest app picks first. */
function kitchenLineToItem(
  line: KitchenLine,
  fallbackWho: string | null,
): DinerRoundItem {
  const meta = (line.dinerMeta ?? {}) as {
    who?: string;
    whoColor?: string;
    tone?: string;
    options?: string[];
    removals?: string[];
    notes?: string;
  };
  const lineTotal = num(line.lineTotal);
  return {
    dishId: line.menuItemId,
    name: line.nameSnapshot,
    tone: meta.tone ?? 'crema',
    qty: line.quantity,
    unitPrice: round2(lineTotal / Math.max(1, line.quantity)),
    lineTotal,
    options: meta.options ?? line.modifiers.map((m) => m.nameSnapshot),
    removals: meta.removals ?? [],
    notes: meta.notes ?? line.kitchenNote ?? '',
    who: meta.who ?? fallbackWho ?? '',
    whoColor: meta.whoColor ?? '',
  };
}
