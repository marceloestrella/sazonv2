import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  DinerBillDetails,
  DinerCartItemDto,
  DinerCategory,
  DinerDish,
  DinerGuest,
  DinerJoinDto,
  DinerJoinResult,
  DinerMenu,
  DinerOrderTracking,
  DinerPaymentMethod,
  DinerPaymentRegistered,
  DinerRound,
  DinerRoundItem,
  DinerSendOrderDto,
  DinerServiceRequest,
  DinerSessionState,
  DinerTable,
} from '@nodedr-restaurant/types';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { OrdersService } from '../orders/orders.service';
import {
  clockTime,
  computeBill,
  kitchenNoteFor,
  round2,
  splitTip,
  trackingStatusOf,
  type GuestTab,
} from './diner-billing';
import { DinerRealtime } from './diner-realtime';
import { appError } from '../../common/errors/app-error';

const TONES = [
  'rojo',
  'ambar',
  'verde',
  'crema',
  'chile',
  'mole',
  'fresco',
  'morado',
  'dorado',
  'cacao',
] as const;

// A visit nobody ordered anything in is forgotten after this long, so the
// next guest to scan the QR starts a fresh table instead of joining strangers.
const IDLE_SESSION_MS = 6 * 60 * 60 * 1000;
const OPEN_ORDER = ['OPEN', 'BILLED'] as const;
const MAX_ORDER_ATTEMPTS = 3;

/** What a connected guest socket is allowed to act on. */
export interface DinerContext {
  sessionId: string;
  tableId: string; // database id
  qrToken: string;
  branchId: string;
  guestId: number;
  guestName: string;
  color: string;
}

interface StoredMeta {
  who?: string;
  whoColor?: string;
  tone?: string;
  options?: string[];
  removals?: string[];
  notes?: string;
}

const num = (d: Prisma.Decimal | number | null | undefined) =>
  d == null ? 0 : Number(d);

@Injectable()
export class DinerService implements OnModuleInit {
  private readonly logger = new Logger(DinerService.name);
  // Paid orders already announced to their table (by the runner's collect or
  // by a previous order.updated), so a guest is told "pagado" exactly once.
  private readonly announcedPaid = new Set<string>();
  // Visits a runner is charging right now: collect() announces the payment
  // and closes the visit itself, so order.updated must not race it.
  private readonly collecting = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
    private readonly live: DinerRealtime,
  ) {}

  onModuleInit() {
    // Keep each table's guests in step with whatever the kitchen, the POS or
    // a runner does to their orders.
    this.realtime.onBranchEvent((branchId, event, payload) => {
      void this.onBranchEvent(branchId, event, payload).catch((err) =>
        this.logger.warn(
          `Diner sync after ${event} failed: ${err instanceof Error ? err.message : String(err)}`,
        ),
      );
    });
  }

  // --- Table and menu -----------------------------------------------------

  async resolveTable(qrToken: string) {
    const table = await this.prisma.table.findUnique({
      where: { qrToken },
      include: {
        floor: { include: { branch: { include: { restaurant: true } } } },
      },
    });
    if (!table)
      throw appError(
        NotFoundException,
        'DINER_QR_INVALID',
        'Este código QR no es válido',
      );
    return table;
  }

  async getTable(qrToken: string): Promise<DinerTable> {
    const table = await this.resolveTable(qrToken);
    return {
      tableId: qrToken,
      number: table.number,
      name: table.name ?? `Mesa ${table.number}`,
      branchName: table.floor.branch.name,
    };
  }

  async getWifi(qrToken: string) {
    const table = await this.resolveTable(qrToken);
    return {
      ssid: table.floor.branch.wifiSsid ?? '',
      password: table.floor.branch.wifiPassword ?? '',
    };
  }

  async getMenu(qrToken: string): Promise<DinerMenu> {
    const table = await this.resolveTable(qrToken);
    const branch = table.floor.branch;
    const categories = await this.prisma.menuCategory.findMany({
      where: { branchId: branch.id, isActive: true, showOnWebsite: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            modifierGroups: {
              orderBy: { sortOrder: 'asc' },
              include: {
                modifierGroup: {
                  include: { modifiers: { orderBy: { sortOrder: 'asc' } } },
                },
              },
            },
          },
        },
      },
    });

    const outCategories: DinerCategory[] = [];
    const dishes: DinerDish[] = [];
    const featured: string[] = [];
    const popularDrinks: string[] = [];
    let toneIndex = 0;
    for (const category of categories) {
      const menuGroup = category.menuGroup === 'bebida' ? 'bebida' : 'comida';
      outCategories.push({
        id: category.id,
        label: category.name,
        emoji: category.emoji,
        menuGroup,
      });
      for (const item of category.items) {
        dishes.push({
          id: item.id,
          name: item.name,
          description: item.description ?? '',
          price: num(item.price),
          categoryId: category.id,
          tone: item.tone ?? TONES[toneIndex++ % TONES.length],
          tags: item.tags,
          mods: item.modifierGroups.map(({ modifierGroup: g }) => ({
            id: g.id,
            label: g.name,
            type: g.maxSelect <= 1 ? 'radio' : 'check',
            required: g.isRequired || g.minSelect > 0,
            options: g.modifiers.map((m) => ({
              id: m.id,
              label: m.name,
              price: num(m.priceAdjustment),
            })),
          })),
          remove: item.removableIngredients,
          image: item.imageUrl,
          menuGroup,
          subcategory: item.subcategory,
          availableFrom: item.availableFrom,
          availableTo: item.availableTo,
          adultsOnly: item.adultsOnly,
        });
        if (item.isFeatured) featured.push(item.id);
        if (item.isPopularDrink) popularDrinks.push(item.id);
      }
    }
    return {
      branchName: branch.name,
      currency: branch.restaurant.currency,
      categories: outCategories,
      dishes,
      featured,
      popularDrinks,
    };
  }

  // --- Visit and guests ---------------------------------------------------

  /** The table's current visit, closing it first if it is over. */
  private async activeSession(tableId: string) {
    const session = await this.prisma.dinerSession.findFirst({
      where: { tableId, status: 'ACTIVE' },
      orderBy: { openedAt: 'desc' },
    });
    if (!session) return null;
    const orders = await this.sessionOrders(session.id);
    const idle =
      orders.length === 0 &&
      Date.now() - session.openedAt.getTime() > IDLE_SESSION_MS;
    if (idle || this.isSettled(orders)) {
      await this.prisma.dinerSession.update({
        where: { id: session.id },
        data: { status: 'CLOSED', closedAt: new Date() },
      });
      return null;
    }
    return session;
  }

  async join(qrToken: string, dto: DinerJoinDto): Promise<DinerJoinResult> {
    const table = await this.resolveTable(qrToken);
    return this.live.serialize(`table:${table.id}`, async () => {
      if (dto.guestId) {
        const guest = await this.prisma.dinerGuest.findUnique({
          where: { id: dto.guestId },
          include: { session: true },
        });
        // A browser restored from a finished (paid) visit must start over.
        if (
          !guest ||
          guest.session.tableId !== table.id ||
          guest.session.status !== 'ACTIVE' ||
          !(await this.activeSession(table.id))
        ) {
          throw appError(
            GoneException,
            'DINER_SESSION_ENDED',
            'La sesión de la mesa terminó',
          );
        }
        return { guestId: guest.id, tableId: qrToken, created: false };
      }

      const session =
        (await this.activeSession(table.id)) ??
        (await this.prisma.dinerSession.create({
          data: { branchId: table.floor.branchId, tableId: table.id },
        }));
      const existing = await this.prisma.dinerGuest.findUnique({
        where: { sessionId_name: { sessionId: session.id, name: dto.name } },
      });
      if (existing) {
        return { guestId: existing.id, tableId: qrToken, created: false };
      }
      const guest = await this.prisma.dinerGuest.create({
        data: { sessionId: session.id, name: dto.name, color: dto.color },
      });
      return { guestId: guest.id, tableId: qrToken, created: true };
    });
  }

  /** Validates a socket's join and returns what it may act on. */
  async contextFor(qrToken: string, guestId: number): Promise<DinerContext> {
    const table = await this.resolveTable(qrToken);
    const guest = await this.prisma.dinerGuest.findUnique({
      where: { id: guestId },
      include: { session: true },
    });
    if (
      !guest ||
      guest.session.tableId !== table.id ||
      guest.session.status !== 'ACTIVE'
    ) {
      throw appError(
        GoneException,
        'DINER_SESSION_ENDED_RESCAN',
        'La sesión de la mesa terminó. Escanea el QR para volver a entrar.',
      );
    }
    return {
      sessionId: guest.sessionId,
      tableId: table.id,
      qrToken,
      branchId: table.floor.branchId,
      guestId: guest.id,
      guestName: guest.name,
      color: guest.color,
    };
  }

  private async currentSession(qrToken: string) {
    const table = await this.resolveTable(qrToken);
    const session = await this.activeSession(table.id);
    return { table, session };
  }

  async sessionState(qrToken: string): Promise<DinerSessionState> {
    const { session } = await this.currentSession(qrToken);
    if (!session) {
      return {
        tableId: qrToken,
        guests: [],
        paidGuestNames: [],
        wholeTablePaid: false,
      };
    }
    const [guests, paid] = await Promise.all([
      this.guests(session.id),
      this.paidState(session.id),
    ]);
    return { tableId: qrToken, guests, ...paid };
  }

  private async guests(sessionId: string): Promise<DinerGuest[]> {
    const rows = await this.prisma.dinerGuest.findMany({
      where: { sessionId },
      orderBy: { joinedAt: 'asc' },
    });
    return rows.map((g) => ({ id: g.id, name: g.name, color: g.color }));
  }

  // --- Orders of a visit --------------------------------------------------

  /** Every order a visit's rounds went into, with who it belongs to. */
  private async sessionOrders(sessionId: string) {
    const items = await this.prisma.orderItem.findMany({
      where: { dinerRound: { sessionId } },
      select: {
        dinerMeta: true,
        order: {
          select: {
            id: true,
            status: true,
            guestName: true,
            totalAmount: true,
            payments: { select: { amount: true } },
          },
        },
      },
    });
    const byId = new Map<
      string,
      (typeof items)[number]['order'] & { color: string }
    >();
    for (const item of items) {
      if (!byId.has(item.order.id)) {
        const meta = (item.dinerMeta ?? {}) as StoredMeta;
        byId.set(item.order.id, { ...item.order, color: meta.whoColor ?? '' });
      }
    }
    return [...byId.values()];
  }

  /** A visit is over once something was paid and nothing is left open. */
  private isSettled(orders: { status: string }[]) {
    return (
      orders.some((o) => o.status === 'PAID') &&
      !orders.some((o) => (OPEN_ORDER as readonly string[]).includes(o.status))
    );
  }

  private async paidState(sessionId: string) {
    const orders = await this.sessionOrders(sessionId);
    const byGuest = new Map<string, string[]>();
    for (const order of orders) {
      if (order.status === 'CANCELLED' || !order.guestName) continue;
      const list = byGuest.get(order.guestName) ?? [];
      list.push(order.status);
      byGuest.set(order.guestName, list);
    }
    const paidGuestNames = [...byGuest.entries()]
      .filter(([, statuses]) => statuses.every((s) => s === 'PAID'))
      .map(([name]) => name);
    return {
      paidGuestNames,
      wholeTablePaid:
        byGuest.size > 0 && paidGuestNames.length === byGuest.size,
    };
  }

  /** Open tabs of a visit: what each guest still owes. */
  async guestTabs(sessionId: string): Promise<GuestTab[]> {
    const orders = await this.sessionOrders(sessionId);
    return orders
      .filter((o) => o.status === 'OPEN' && o.guestName)
      .map((o) => ({
        guestName: o.guestName as string,
        color: o.color,
        orderId: o.id,
        balance: round2(
          num(o.totalAmount) -
            o.payments.reduce((sum, p) => sum + num(p.amount), 0),
        ),
      }))
      .filter((t) => t.balance > 0);
  }

  async rounds(qrToken: string): Promise<DinerRound[]> {
    const { table, session } = await this.currentSession(qrToken);
    if (!session) return [];
    const rounds = await this.prisma.dinerRound.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          where: { status: { not: 'CANCELLED' } },
          select: {
            menuItemId: true,
            nameSnapshot: true,
            quantity: true,
            lineTotal: true,
            dinerMeta: true,
          },
        },
      },
    });
    const timeZone = table.floor.branch.restaurant.timezone;
    return rounds.map((r) => ({
      id: r.id,
      who: r.who,
      time: clockTime(r.createdAt, timeZone),
      items: r.items.map(toRoundItem),
    }));
  }

  async tracking(qrToken: string): Promise<DinerOrderTracking[]> {
    const { session } = await this.currentSession(qrToken);
    if (!session) return [];
    const rounds = await this.prisma.dinerRound.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    return this.trackingFor(rounds.map((r) => r.id));
  }

  private async trackingFor(roundIds: number[]): Promise<DinerOrderTracking[]> {
    if (roundIds.length === 0) return [];
    const rounds = await this.prisma.dinerRound.findMany({
      where: { id: { in: roundIds } },
      select: {
        id: true,
        createdAt: true,
        items: {
          select: {
            status: true,
            kotItems: {
              select: {
                status: true,
                kot: {
                  select: {
                    status: true,
                    acceptedAt: true,
                    readyAt: true,
                    servedAt: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    return rounds.map((round) => {
      if (round.items.length === 0) {
        return {
          eventId: round.id,
          roundId: round.id,
          status: 'cancelled' as const,
          createdAt: round.createdAt.toISOString(),
          updatedAt: null,
        };
      }
      const statuses: string[] = [];
      let updatedAt: Date | null = null;
      for (const item of round.items) {
        if (item.status === 'CANCELLED') {
          statuses.push('CANCELLED');
          continue;
        }
        if (item.kotItems.length === 0) statuses.push('NEW');
        for (const k of item.kotItems) {
          statuses.push(k.kot.status === 'REJECTED' ? 'REJECTED' : k.status);
          for (const at of [k.kot.acceptedAt, k.kot.readyAt, k.kot.servedAt]) {
            if (at && (!updatedAt || at > updatedAt)) updatedAt = at;
          }
        }
      }
      return {
        eventId: round.id,
        roundId: round.id,
        status: trackingStatusOf(statuses),
        createdAt: round.createdAt.toISOString(),
        updatedAt: updatedAt ? updatedAt.toISOString() : null,
      };
    });
  }

  async serviceRequests(qrToken: string): Promise<DinerServiceRequest[]> {
    const { session } = await this.currentSession(qrToken);
    if (!session) return [];
    const rows = await this.prisma.tableRequest.findMany({
      where: { dinerSessionId: session.id },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => {
      const payload = (r.payload ?? null) as {
        guestNames?: string[];
        method?: DinerPaymentMethod;
        tipPercent?: number;
      } | null;
      return {
        eventId: r.id,
        kind: r.type === 'BILL' ? 'bill' : 'call',
        reason: r.reason ?? (r.type === 'BILL' ? 'Cuenta' : 'Mesero'),
        guestName: r.guestName ?? '',
        status: r.resolvedAt ? 'resolved' : 'open',
        createdAt: r.createdAt.toISOString(),
        guestNames: payload?.guestNames ?? null,
        method: payload?.method ?? null,
        tipPercent: payload?.tipPercent ?? null,
      };
    });
  }

  // --- Sending a round ----------------------------------------------------

  /**
   * Sends the shared cart to the kitchen as one round. Each line goes onto the
   * tab (order) of the guest it belongs to, so every guest can later pay their
   * own bill. Retrying with the same requestId returns the same round.
   */
  async sendRound(ctx: DinerContext, dto: DinerSendOrderDto) {
    return this.live.serialize(`table:${ctx.tableId}`, async () => {
      if (dto.requestId) {
        const existing = await this.prisma.dinerRound.findUnique({
          where: {
            sessionId_clientRequestId: {
              sessionId: ctx.sessionId,
              clientRequestId: dto.requestId,
            },
          },
        });
        if (existing)
          return { round: await this.roundDto(existing.id), replay: true };
      }

      const guests = await this.prisma.dinerGuest.findMany({
        where: { sessionId: ctx.sessionId },
      });
      const guestByName = new Map(guests.map((g) => [g.name, g]));
      const unknown = dto.items.find((i) => !guestByName.has(i.who.trim()));
      if (unknown) {
        throw appError(
          BadRequestException,
          'DINER_GUEST_NOT_SEATED',
          `${unknown.who} no está sentado en esta mesa.`,
          { who: unknown.who },
        );
      }

      const round = await this.prisma.dinerRound.create({
        data: {
          sessionId: ctx.sessionId,
          who: dto.who,
          clientRequestId: dto.requestId ?? null,
        },
      });
      try {
        const byGuest = new Map<string, DinerCartItemDto[]>();
        for (const item of dto.items) {
          const name = item.who.trim();
          byGuest.set(name, [...(byGuest.get(name) ?? []), item]);
        }
        for (const [name, items] of byGuest) {
          const guest = guestByName.get(name)!;
          await this.addToGuestTab(ctx, guest, round.id, items);
        }
      } catch (err) {
        // Nothing reached the kitchen for a failed round (each tab write is
        // its own transaction, so drop any part that did go through).
        await this.prisma.orderItem
          .count({ where: { dinerRoundId: round.id } })
          .then((n) =>
            n === 0
              ? this.prisma.dinerRound.delete({ where: { id: round.id } })
              : undefined,
          )
          .catch(() => undefined);
        throw err;
      }
      return { round: await this.roundDto(round.id), replay: false };
    });
  }

  private async addToGuestTab(
    ctx: DinerContext,
    guest: { id: number; name: string; color: string; orderId: string | null },
    roundId: number,
    items: DinerCartItemDto[],
  ) {
    const cartItems = items.map((i) => ({
      menuItemId: i.dishId,
      quantity: i.qty,
      modifierIds: i.modifierIds,
      kitchenNote: kitchenNoteFor(i.removals, i.notes),
    }));
    const lineExtras = items.map((i) => ({
      dinerRoundId: roundId,
      dinerMeta: {
        who: guest.name,
        whoColor: i.whoColor || guest.color,
        tone: i.tone,
        options: i.options,
        removals: i.removals,
        notes: i.notes,
      } satisfies StoredMeta,
    }));

    // Keep adding to the guest's tab while it is open and unpaid; once a
    // payment was taken on it, the next round starts a new tab.
    if (guest.orderId) {
      const open = await this.prisma.order.findFirst({
        where: { id: guest.orderId, status: 'OPEN', payments: { none: {} } },
        select: { id: true },
      });
      if (open) {
        await this.orders.addItems(ctx.branchId, open.id, cartItems, {
          enforceModifierLimits: true,
          websiteOnly: true,
          lineExtras,
        });
        return;
      }
    }

    const createdById = await this.staffFor(ctx);
    for (let attempt = 1; ; attempt++) {
      try {
        const order = await this.orders.createOrder(
          ctx.branchId,
          createdById,
          {
            type: 'QR_ORDER',
            tableId: ctx.tableId,
            guestName: guest.name,
            items: cartItems,
          },
          { channel: 'ONLINE', lineExtras },
        );
        await this.prisma.dinerGuest.update({
          where: { id: guest.id },
          data: { orderId: order.id },
        });
        return;
      } catch (err) {
        // Two orders racing for the same daily order number: try again.
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002' &&
          attempt < MAX_ORDER_ATTEMPTS
        ) {
          continue;
        }
        throw err;
      }
    }
  }

  // Order.createdById is required but a guest has no staff account: attribute
  // the order to the table's waiter, else any staff member of the branch.
  private async staffFor(ctx: DinerContext) {
    const table = await this.prisma.table.findUniqueOrThrow({
      where: { id: ctx.tableId },
      select: { assignedWaiterId: true },
    });
    const id =
      table.assignedWaiterId ??
      (
        await this.prisma.userBranch.findFirst({
          where: { branchId: ctx.branchId },
          orderBy: { userId: 'asc' },
        })
      )?.userId;
    if (!id) {
      throw appError(
        NotFoundException,
        'DINER_NO_STAFF',
        'Esta sucursal no tiene personal para recibir pedidos',
      );
    }
    return id;
  }

  private async roundDto(roundId: number): Promise<DinerRound> {
    const round = await this.prisma.dinerRound.findUniqueOrThrow({
      where: { id: roundId },
      include: {
        session: {
          select: {
            table: {
              select: {
                floor: {
                  select: {
                    branch: {
                      select: { restaurant: { select: { timezone: true } } },
                    },
                  },
                },
              },
            },
          },
        },
        items: {
          where: { status: { not: 'CANCELLED' } },
          select: {
            menuItemId: true,
            nameSnapshot: true,
            quantity: true,
            lineTotal: true,
            dinerMeta: true,
          },
        },
      },
    });
    return {
      id: round.id,
      who: round.who,
      time: clockTime(
        round.createdAt,
        round.session.table.floor.branch.restaurant.timezone,
      ),
      items: round.items.map(toRoundItem),
    };
  }

  async roundTracking(roundId: number) {
    return (await this.trackingFor([roundId]))[0];
  }

  // --- Waiter and bill requests -------------------------------------------

  /** "Call the waiter": one open call per table, the latest reason wins. */
  async callWaiter(ctx: DinerContext, reason: string) {
    const clean = reason.trim().slice(0, 120) || 'Mesero';
    const open = await this.prisma.tableRequest.findFirst({
      where: {
        dinerSessionId: ctx.sessionId,
        type: 'WAITER',
        resolvedAt: null,
      },
    });
    const request = open
      ? await this.prisma.tableRequest.update({
          where: { id: open.id },
          data: { reason: clean, guestName: ctx.guestName },
        })
      : await this.prisma.tableRequest.create({
          data: {
            branchId: ctx.branchId,
            tableId: ctx.tableId,
            type: 'WAITER',
            dinerSessionId: ctx.sessionId,
            guestName: ctx.guestName,
            reason: clean,
          },
        });
    await this.announceRequest(ctx, request.id, 'WAITER', clean);
    return request;
  }

  /**
   * A guest asks to pay for some accounts (their own or several) with a
   * method and tip. One open bill request per payer: asking again replaces
   * the previous one.
   */
  async requestPayment(
    ctx: DinerContext,
    guestNames: string[],
    method: DinerPaymentMethod,
    tipPercent: number,
  ) {
    const tabs = await this.guestTabs(ctx.sessionId);
    let bill: DinerBillDetails;
    try {
      bill = computeBill({
        payerName: ctx.guestName,
        guestNames,
        method,
        tipPercent,
        tabs,
      });
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'No se pudo calcular la cuenta',
      );
    }
    const payload = {
      guestNames: bill.guestNames,
      method,
      tipPercent,
    } satisfies Prisma.InputJsonValue;
    const open = await this.prisma.tableRequest.findFirst({
      where: {
        dinerSessionId: ctx.sessionId,
        type: 'BILL',
        resolvedAt: null,
        guestName: ctx.guestName,
      },
    });
    const reason = `Cuenta · ${method === 'card' ? 'tarjeta' : 'efectivo'}`;
    const request = open
      ? await this.prisma.tableRequest.update({
          where: { id: open.id },
          data: { payload, reason },
        })
      : await this.prisma.tableRequest.create({
          data: {
            branchId: ctx.branchId,
            tableId: ctx.tableId,
            type: 'BILL',
            dinerSessionId: ctx.sessionId,
            guestName: ctx.guestName,
            reason,
            payload,
          },
        });
    await this.announceRequest(ctx, request.id, 'BILL', reason);
    return { request, bill };
  }

  private async announceRequest(
    ctx: DinerContext,
    requestId: string,
    type: 'WAITER' | 'BILL',
    reason: string,
  ) {
    this.realtime.emitToBranch(ctx.branchId, 'table.request', {
      id: requestId,
    });
    const table = await this.prisma.table.findUnique({
      where: { id: ctx.tableId },
      select: { name: true, number: true },
    });
    const tableName = table?.name ?? `Mesa ${table?.number ?? ''}`;
    try {
      await this.notifications.notifyByPermission(ctx.branchId, 'tables.view', {
        type: type === 'BILL' ? 'table.bill' : 'table.waiter',
        title:
          type === 'BILL'
            ? `${tableName} pide la cuenta`
            : `${tableName} llama al mesero`,
        body: `${ctx.guestName}: ${reason}`,
        entity: 'Table',
        entityId: ctx.tableId,
      });
    } catch {
      // Best-effort: the request row and live event already exist.
    }
  }

  // --- Collecting a bill (runner) -----------------------------------------

  /** The figures an open bill request currently asks for. */
  async billForRequest(request: {
    dinerSessionId: string | null;
    guestName: string | null;
    payload: Prisma.JsonValue;
  }): Promise<DinerBillDetails | null> {
    if (!request.dinerSessionId || !request.payload) return null;
    const payload = request.payload as {
      guestNames?: string[];
      method?: DinerPaymentMethod;
      tipPercent?: number;
    };
    try {
      return computeBill({
        payerName: request.guestName ?? '',
        guestNames: payload.guestNames ?? [],
        method: payload.method ?? 'cash',
        tipPercent: payload.tipPercent ?? 0,
        tabs: await this.guestTabs(request.dinerSessionId),
      });
    } catch {
      return null;
    }
  }

  /**
   * Charges a bill request: each selected guest's tab is checked out in full
   * (with its share of the tip) through the normal checkout, so the money
   * lands in sales, payments and the cash closing like any other bill.
   * `version` must match what the runner was shown.
   */
  async collect(
    branchId: string,
    requestId: string,
    userId: string,
    version: string,
    tendered?: number,
  ) {
    const request = await this.prisma.tableRequest.findFirst({
      where: { id: requestId, branchId, type: 'BILL' },
    });
    if (!request || !request.dinerSessionId) {
      throw appError(
        NotFoundException,
        'DINER_BILL_REQUEST_NOT_FOUND',
        'Solicitud de cuenta no encontrada',
      );
    }
    const sessionId = request.dinerSessionId;
    return this.live.serialize(`table:${request.tableId}`, async () => {
      const fresh = await this.prisma.tableRequest.findUniqueOrThrow({
        where: { id: requestId },
      });
      if (fresh.resolvedAt) {
        throw new ConflictException({ code: 'already_resolved' });
      }
      const bill = await this.billForRequest(fresh);
      if (!bill) throw new ConflictException({ code: 'bill_cancelled' });
      if (bill.version !== version) {
        throw new ConflictException({ code: 'bill_changed', bill });
      }

      const tabs = (await this.guestTabs(sessionId)).filter((t) =>
        bill.guestNames.includes(t.guestName),
      );
      const tips = splitTip(tabs, bill.tip);
      const method = bill.method === 'card' ? 'CARD' : 'CASH';
      this.collecting.add(sessionId);
      try {
        tabs.forEach((t) => this.announcedPaid.add(t.orderId));
        let change = 0;
        for (const [i, tab] of tabs.entries()) {
          const tip = tips.get(tab.orderId) ?? 0;
          const amount = round2(tab.balance + tip);
          // All the cash is handed over with the last tab's payment.
          const isLast = i === tabs.length - 1;
          const cashTendered =
            method === 'CASH' && isLast && tendered && tendered > 0
              ? round2(tendered - (bill.total - amount))
              : undefined;
          if (cashTendered !== undefined && cashTendered > amount) {
            change = round2(cashTendered - amount);
          }
          await this.orders.checkout(branchId, tab.orderId, userId, {
            tipAmount: tip,
            payments: [
              {
                method,
                amount,
                ...(cashTendered !== undefined && cashTendered > amount
                  ? { tendered: cashTendered }
                  : {}),
              },
            ],
            requestId: `diner-${version}-${tab.orderId}`.slice(0, 64),
          });
        }

        await this.prisma.$transaction([
          this.prisma.dinerSettlement.create({
            data: {
              sessionId,
              tableRequestId: requestId,
              payerName: bill.payerName,
              guestNames: bill.guestNames,
              method: bill.method,
              tipPercent: bill.tipPercent,
              subtotal: bill.subtotal,
              tipAmount: bill.tip,
              total: bill.total,
              collectedById: userId,
            },
          }),
          this.prisma.tableRequest.update({
            where: { id: requestId },
            data: { resolvedAt: new Date() },
          }),
        ]);
        this.realtime.emitToBranch(branchId, 'table.request', {
          id: requestId,
        });

        const outstanding = round2(
          (await this.guestTabs(sessionId)).reduce((s, t) => s + t.balance, 0),
        );
        const closing = outstanding <= 0;
        const event: DinerPaymentRegistered = {
          tableId: await this.qrTokenOf(request.tableId),
          payerName: bill.payerName,
          payment: { guestNames: bill.guestNames },
          outstanding,
          tableSessionStatus: closing ? 'settled' : 'consuming',
        };
        this.live.emit(sessionId, 'PaymentRegistered', event);
        await this.closeIfSettled(sessionId);
        return { bill, change, outstanding };
      } finally {
        this.collecting.delete(sessionId);
      }
    });
  }

  private async qrTokenOf(tableId: string) {
    const table = await this.prisma.table.findUnique({
      where: { id: tableId },
      select: { qrToken: true },
    });
    return table?.qrToken ?? '';
  }

  private async closeIfSettled(sessionId: string) {
    const session = await this.prisma.dinerSession.findUnique({
      where: { id: sessionId },
      include: { table: { select: { qrToken: true } } },
    });
    if (!session || session.status !== 'ACTIVE') return;
    if (!this.isSettled(await this.sessionOrders(sessionId))) return;
    await this.prisma.$transaction([
      this.prisma.dinerSession.update({
        where: { id: sessionId },
        data: { status: 'CLOSED', closedAt: new Date() },
      }),
      // Calls and bills of a finished visit are no longer pending.
      this.prisma.tableRequest.updateMany({
        where: { dinerSessionId: sessionId, resolvedAt: null },
        data: { resolvedAt: new Date() },
      }),
    ]);
    this.realtime.emitToBranch(session.branchId, 'table.request', {
      sessionId,
    });
    this.live.closeSession(sessionId, session.table.qrToken ?? '');
  }

  // --- Reacting to the rest of the system ---------------------------------

  private async sessionOfOrder(orderId: string) {
    const round = await this.prisma.dinerRound.findFirst({
      where: { items: { some: { orderId } }, session: { status: 'ACTIVE' } },
      select: { sessionId: true },
    });
    if (round) return round.sessionId;
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { tableId: true },
    });
    if (!order?.tableId) return null;
    const session = await this.prisma.dinerSession.findFirst({
      where: { tableId: order.tableId, status: 'ACTIVE' },
      select: { id: true },
    });
    return session?.id ?? null;
  }

  private async onBranchEvent(
    _branchId: string,
    event: string,
    payload: unknown,
  ) {
    const body = (payload ?? {}) as Record<string, unknown>;
    if (event === 'kot.updated' && typeof body.orderId === 'string') {
      const sessionId = await this.sessionOfOrder(body.orderId);
      if (!sessionId) return;
      const roundIds = new Set<number>(
        Array.isArray(body.dinerRoundIds)
          ? body.dinerRoundIds.filter(
              (id): id is number => typeof id === 'number',
            )
          : [],
      );
      if (typeof body.id === 'string') {
        const rounds = await this.prisma.orderItem.findMany({
          where: {
            kotItems: { some: { kotId: body.id } },
            dinerRoundId: { not: null },
          },
          select: { dinerRoundId: true },
          distinct: ['dinerRoundId'],
        });
        rounds.forEach((r) => {
          if (r.dinerRoundId !== null) roundIds.add(r.dinerRoundId);
        });
      }
      const tracking = await this.trackingFor([...roundIds]);
      for (const t of tracking)
        this.live.emit(sessionId, 'OrderStatusChanged', t);
      return;
    }

    if (event === 'order.updated' && typeof body.id === 'string') {
      const orderId = body.id;
      const sessionId = await this.sessionOfOrder(orderId);
      if (!sessionId) return;
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: { status: true, guestName: true, tableId: true },
      });
      if (order?.status === 'CANCELLED') {
        const rounds = await this.prisma.dinerRound.findMany({
          where: { sessionId, items: { some: { orderId } } },
          select: { id: true },
        });
        for (const t of await this.trackingFor(rounds.map((r) => r.id))) {
          this.live.emit(sessionId, 'OrderStatusChanged', t);
        }
      }
      // Paid at the POS (not through a runner's collect): tell the table.
      if (order?.status === 'PAID' && !this.announcedPaid.has(orderId)) {
        this.announcedPaid.add(orderId);
        const outstanding = round2(
          (await this.guestTabs(sessionId)).reduce((s, t) => s + t.balance, 0),
        );
        const event: DinerPaymentRegistered = {
          tableId: order.tableId ? await this.qrTokenOf(order.tableId) : '',
          payerName: null,
          payment: { guestNames: order.guestName ? [order.guestName] : [] },
          outstanding,
          tableSessionStatus: outstanding <= 0 ? 'settled' : 'consuming',
        };
        this.live.emit(sessionId, 'PaymentRegistered', event);
      }
      if (!this.collecting.has(sessionId)) await this.closeIfSettled(sessionId);
      return;
    }

    if (event === 'table.request' && typeof body.id === 'string') {
      const request = await this.prisma.tableRequest.findUnique({
        where: { id: body.id },
        select: { dinerSessionId: true, createdAt: true, resolvedAt: true },
      });
      if (!request?.dinerSessionId) return;
      // roundId null = "assistance changed": the guest app reloads its list.
      const tracking: DinerOrderTracking = {
        eventId: 0,
        roundId: null,
        status: request.resolvedAt ? 'resolved' : 'open',
        createdAt: request.createdAt.toISOString(),
        updatedAt: (request.resolvedAt ?? request.createdAt).toISOString(),
      };
      this.live.emit(request.dinerSessionId, 'OrderStatusChanged', tracking);
    }
  }
}

function toRoundItem(item: {
  menuItemId: string;
  nameSnapshot: string;
  quantity: number;
  lineTotal: Prisma.Decimal;
  dinerMeta: Prisma.JsonValue;
}): DinerRoundItem {
  const meta = (item.dinerMeta ?? {}) as StoredMeta;
  const lineTotal = num(item.lineTotal);
  return {
    dishId: item.menuItemId,
    name: item.nameSnapshot,
    tone: meta.tone ?? 'crema',
    qty: item.quantity,
    unitPrice: round2(lineTotal / Math.max(1, item.quantity)),
    lineTotal,
    options: meta.options ?? [],
    removals: meta.removals ?? [],
    notes: meta.notes ?? '',
    who: meta.who ?? '',
    whoColor: meta.whoColor ?? '',
  };
}
