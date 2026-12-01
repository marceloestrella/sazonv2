import {
  ForbiddenException,
  GoneException,
  HttpException,
  Logger,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import {
  dinerCartItemSchema,
  dinerPaymentRequestSchema,
  dinerSendOrderSchema,
} from '@nodedr-restaurant/types';
import type { Namespace, Socket } from 'socket.io';
import { z } from 'zod';
import { DinerRealtime } from './diner-realtime';
import { DinerService, type DinerContext } from './diner.service';
import { appError } from '../../common/errors/app-error';

const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:1995')
  .split(',')
  .map((o) => o.trim())
  .filter((o) => o && o !== '*');

const joinSchema = z.object({
  qrToken: z.string().min(8).max(128),
  guestId: z.number().int().positive(),
  announce: z.boolean().optional(),
});

// After a guest's last connection drops (reload, backgrounded tab, flaky
// wifi), wait this long before telling the table they left.
const LEAVE_GRACE_MS = 5_000;
// Per connection: a guest taps, they do not script. Generous for humans.
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 120;

type AckResponse =
  { ok: true; data?: unknown } | { ok: false; error: string; status: number };

interface SocketState {
  ctx?: DinerContext;
  hits: number[];
}

/**
 * Live channel of the guest table app (socket.io namespace /diner). A socket
 * first joins its table with the guest id returned by POST /diner/:qr/join;
 * every other message acts on that table only. Each message is acknowledged
 * with { ok, data } or { ok: false, error } so the app can show what failed.
 * A message with several arguments arrives as an array body.
 */
@SkipThrottle()
@WebSocketGateway({
  namespace: '/diner',
  cors: { origin: corsOrigins, credentials: true },
})
export class DinerGateway implements OnGatewayInit, OnGatewayDisconnect {
  private readonly logger = new Logger(DinerGateway.name);
  // guestId -> sockets currently connected as that guest
  private readonly presence = new Map<number, Set<string>>();
  private readonly leaveTimers = new Map<number, NodeJS.Timeout>();

  constructor(
    private readonly diner: DinerService,
    private readonly live: DinerRealtime,
  ) {}

  afterInit(namespace: Namespace) {
    this.live.attach(namespace);
  }

  private state(client: Socket): SocketState {
    const data = client.data as SocketState;
    data.hits ??= [];
    return data;
  }

  /**
   * Runs a handler with rate limiting and turns the outcome into the
   * acknowledgement the app receives ({ ok, data } or { ok: false, error }).
   */
  private async handle(
    client: Socket,
    fn: (state: SocketState) => unknown,
  ): Promise<AckResponse> {
    const state = this.state(client);
    const now = Date.now();
    state.hits = state.hits.filter((t) => now - t < RATE_WINDOW_MS);
    state.hits.push(now);
    if (state.hits.length > RATE_LIMIT) {
      return {
        ok: false,
        error: 'Demasiadas acciones, espera un momento.',
        status: 429,
      };
    }
    try {
      const data = await fn(state);
      return { ok: true, data };
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: 'Datos inválidos', status: 400 };
      }
      if (err instanceof HttpException) {
        return {
          ok: false,
          error: messageOf(err.getResponse()),
          status: err.getStatus(),
        };
      }
      this.logger.warn(
        `Diner action failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        ok: false,
        error: 'No se pudo completar la acción',
        status: 500,
      };
    }
  }

  private requireCtx(state: SocketState): DinerContext {
    if (!state.ctx) {
      throw appError(
        GoneException,
        'DINER_SESSION_ENDED_RESCAN',
        'La sesión de la mesa terminó. Escanea el QR para volver a entrar.',
      );
    }
    return state.ctx;
  }

  @SubscribeMessage('JoinTableGroup')
  join(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    return this.handle(client, async (state) => {
      const dto = joinSchema.parse(body);
      const ctx = await this.diner.contextFor(dto.qrToken, dto.guestId);
      if (state.ctx && state.ctx.sessionId !== ctx.sessionId) {
        await client.leave(DinerRealtime.room(state.ctx.sessionId));
        await client.leave(
          DinerRealtime.guestRoom(state.ctx.sessionId, state.ctx.guestId),
        );
        this.dropPresence(client, state.ctx);
      } else if (state.ctx && state.ctx.guestId !== ctx.guestId) {
        await client.leave(
          DinerRealtime.guestRoom(state.ctx.sessionId, state.ctx.guestId),
        );
      }
      state.ctx = ctx;
      await client.join(DinerRealtime.room(ctx.sessionId));
      await client.join(DinerRealtime.guestRoom(ctx.sessionId, ctx.guestId));

      const sockets = this.presence.get(ctx.guestId) ?? new Set<string>();
      sockets.add(client.id);
      this.presence.set(ctx.guestId, sockets);
      clearTimeout(this.leaveTimers.get(ctx.guestId));
      this.leaveTimers.delete(ctx.guestId);

      if (dto.announce) {
        client.to(DinerRealtime.room(ctx.sessionId)).emit('GuestJoined', {
          id: ctx.guestId,
          name: ctx.guestName,
          color: ctx.color,
        });
      }
      client.emit('CartSnapshot', this.live.cart(ctx.sessionId, ctx.guestId));
      return { guestId: ctx.guestId };
    });
  }

  @SubscribeMessage('AddCartItem')
  addCartItem(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    return this.handle(client, (state) => {
      const ctx = this.requireCtx(state);
      const args: unknown[] = Array.isArray(body)
        ? (body as unknown[])
        : [body];
      const [rawItem, rawKey] = args;
      const item = dinerCartItemSchema.parse(rawItem);
      if (item.who.trim() !== ctx.guestName)
        throw appError(
          ForbiddenException,
          'DINER_ONLY_OWN_DISHES',
          'Solo puedes modificar tus platillos',
        );
      const key = z.string().min(1).max(500).parse(rawKey);
      this.live.putCartItem(ctx.sessionId, ctx.guestId, key, item);
      this.live.emitGuest(
        ctx.sessionId,
        ctx.guestId,
        'CartSnapshot',
        this.live.cart(ctx.sessionId, ctx.guestId),
      );
    });
  }

  @SubscribeMessage('IncrementCartItem')
  incrementCartItem(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ) {
    return this.handle(client, (state) => {
      const ctx = this.requireCtx(state);
      const args: unknown[] = Array.isArray(body) ? body : [body];
      const [rawItem, rawKey, rawDelta] = args;
      const item = dinerCartItemSchema.parse(rawItem);
      if (item.who.trim() !== ctx.guestName)
        throw appError(
          ForbiddenException,
          'DINER_ONLY_OWN_DISHES',
          'Solo puedes modificar tus platillos',
        );
      const key = z.string().min(1).max(500).parse(rawKey);
      const delta = z
        .number()
        .int()
        .min(-50)
        .max(50)
        .refine((n) => n !== 0)
        .parse(rawDelta);
      this.live.incrementCartItem(ctx.sessionId, ctx.guestId, key, item, delta);
      this.live.emitGuest(
        ctx.sessionId,
        ctx.guestId,
        'CartSnapshot',
        this.live.cart(ctx.sessionId, ctx.guestId),
      );
    });
  }

  @SubscribeMessage('GetCart')
  getCart(@ConnectedSocket() client: Socket) {
    return this.handle(client, (state) => {
      const ctx = this.requireCtx(state);
      return this.live.cart(ctx.sessionId, ctx.guestId);
    });
  }

  @SubscribeMessage('RemoveCartItem')
  removeCartItem(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ) {
    return this.handle(client, (state) => {
      const ctx = this.requireCtx(state);
      const key = z
        .string()
        .min(1)
        .max(500)
        .parse(Array.isArray(body) ? body[0] : body);
      this.live.removeCartItem(ctx.sessionId, ctx.guestId, key);
      this.live.emitGuest(
        ctx.sessionId,
        ctx.guestId,
        'CartSnapshot',
        this.live.cart(ctx.sessionId, ctx.guestId),
      );
    });
  }

  @SubscribeMessage('SendOrder')
  sendOrder(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    return this.handle(client, async (state) => {
      const ctx = this.requireCtx(state);
      const dto = dinerSendOrderSchema.parse(body);
      const result = await this.live.serialize(
        `cart-send:${ctx.tableId}:${ctx.guestId}`,
        async () => {
          const entries = this.live.cartEntries(ctx.sessionId, ctx.guestId);
          const currentByKey = new Map(entries);
          const selectedKeys = dto.keys
            ? [...new Set(dto.keys)].filter((key) => currentByKey.has(key))
            : [];
          const items = dto.keys
            ? selectedKeys.map((key) => currentByKey.get(key)!)
            : dto.items;
          if (dto.keys && items.length === 0) return null;
          if (
            !dto.keys &&
            items.some((item) => item.who.trim() !== ctx.guestName)
          )
            throw appError(
              ForbiddenException,
              'DINER_ONLY_OWN_DISHES',
              'Solo puedes modificar tus platillos',
            );
          const forced = items.map((item) => ({ ...item, who: ctx.guestName }));
          const sentKeys = dto.keys ? selectedKeys : [];
          const sent = await this.diner.sendRound(ctx, {
            ...dto,
            items: forced,
            who: ctx.guestName,
          });
          if (!sent.replay) {
            this.live.removeKeys(ctx.sessionId, ctx.guestId, sentKeys);
            const remaining = this.live.cart(ctx.sessionId, ctx.guestId);
            this.live.emit(ctx.sessionId, 'NewRound', sent.round);
            this.live.emitGuest(
              ctx.sessionId,
              ctx.guestId,
              'CartSnapshot',
              remaining,
            );
            if (remaining.length === 0)
              this.live.emitGuest(ctx.sessionId, ctx.guestId, 'CartCleared');
            return sent;
          }
          return sent;
        },
      );
      if (!result) return null;
      const { round, replay } = result;
      if (!replay) {
        const tracking = await this.diner.roundTracking(round.id);
        if (tracking)
          this.live.emit(ctx.sessionId, 'OrderStatusChanged', tracking);
      }
      return round;
    });
  }

  @SubscribeMessage('CallWaiter')
  callWaiter(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    return this.handle(client, async (state) => {
      const ctx = this.requireCtx(state);
      const reason = z
        .string()
        .max(120)
        .parse(Array.isArray(body) ? body[0] : body);
      await this.diner.callWaiter(ctx, reason);
      this.live.emit(ctx.sessionId, 'WaiterCalled', reason, ctx.guestName);
    });
  }

  @SubscribeMessage('RequestBill')
  requestBill(@ConnectedSocket() client: Socket) {
    return this.handle(client, async (state) => {
      const ctx = this.requireCtx(state);
      const { bill } = await this.diner.requestPayment(
        ctx,
        [ctx.guestName],
        'cash',
        0,
      );
      this.live.emit(ctx.sessionId, 'BillRequested', ctx.guestName);
      return bill;
    });
  }

  @SubscribeMessage('RequestPayment')
  requestPayment(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ) {
    return this.handle(client, async (state) => {
      const ctx = this.requireCtx(state);
      const dto = dinerPaymentRequestSchema.parse(body);
      const { bill } = await this.diner.requestPayment(
        ctx,
        dto.guestNames,
        dto.method,
        dto.tipPercent,
      );
      this.live.emit(ctx.sessionId, 'BillRequested', ctx.guestName);
      return bill;
    });
  }

  handleDisconnect(client: Socket) {
    const ctx = (client.data as SocketState | undefined)?.ctx;
    if (ctx) this.dropPresence(client, ctx);
  }

  private dropPresence(client: Socket, ctx: DinerContext) {
    const sockets = this.presence.get(ctx.guestId);
    if (!sockets) return;
    sockets.delete(client.id);
    if (sockets.size > 0) return;
    this.presence.delete(ctx.guestId);
    clearTimeout(this.leaveTimers.get(ctx.guestId));
    const timer = setTimeout(() => {
      this.leaveTimers.delete(ctx.guestId);
      if (this.presence.has(ctx.guestId)) return;
      // Presence only: the guest stays on the table (and keeps their tab).
      this.live.emit(ctx.sessionId, 'GuestLeft', {
        id: ctx.guestId,
        name: ctx.guestName,
        color: ctx.color,
      });
    }, LEAVE_GRACE_MS);
    // Never keep the process alive just to announce a departure.
    timer.unref();
    this.leaveTimers.set(ctx.guestId, timer);
  }
}

function messageOf(response: string | object): string {
  if (typeof response === 'string') return response;
  const message = (response as { message?: unknown }).message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) return message.join(', ');
  return 'No se pudo completar la acción';
}
