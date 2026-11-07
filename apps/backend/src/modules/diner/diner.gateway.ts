import { HttpException, Logger } from '@nestjs/common';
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
      throw new HttpException(
        'La sesión de la mesa terminó. Escanea el QR para volver a entrar.',
        410,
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
        this.dropPresence(client, state.ctx);
      }
      state.ctx = ctx;
      await client.join(DinerRealtime.room(ctx.sessionId));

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
      const cart = this.live.cart(ctx.sessionId);
      if (cart.length > 0) client.emit('CartSnapshot', cart);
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
      const key = z.string().min(1).max(500).parse(rawKey);
      this.live.putCartItem(ctx.sessionId, key, item);
      this.live.emit(
        ctx.sessionId,
        'CartSnapshot',
        this.live.cart(ctx.sessionId),
      );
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
      this.live.removeCartItem(ctx.sessionId, key);
      this.live.emit(
        ctx.sessionId,
        'CartSnapshot',
        this.live.cart(ctx.sessionId),
      );
    });
  }

  @SubscribeMessage('SendOrder')
  sendOrder(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    return this.handle(client, async (state) => {
      const ctx = this.requireCtx(state);
      const dto = dinerSendOrderSchema.parse(body);
      const { round, replay } = await this.diner.sendRound(ctx, dto);
      if (!replay) {
        this.live.emit(ctx.sessionId, 'NewRound', round);
        this.live.clearCart(ctx.sessionId);
        this.live.emit(ctx.sessionId, 'CartCleared');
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
