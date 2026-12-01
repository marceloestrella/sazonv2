import { BadRequestException, Injectable } from '@nestjs/common';
import type { DinerCartItemDto } from '@nodedr-restaurant/types';
import type { Namespace } from 'socket.io';
import { appError } from '../../common/errors/app-error';

/**
 * Live state of the guest table app that does not need to survive a restart:
 * the shared cart each table is filling in, and who is connected right now.
 * One backend process serves every table, so plain in-memory maps are enough.
 *
 * Events are sent to the room of a diner session (one visit to one table).
 */
@Injectable()
export class DinerRealtime {
  private namespace: Namespace | null = null;
  private readonly carts = new Map<
    string,
    Map<number, Map<string, DinerCartItemDto>>
  >();
  private readonly locks = new Map<string, Promise<unknown>>();

  attach(namespace: Namespace) {
    this.namespace = namespace;
  }

  static room(sessionId: string) {
    return `diner-session:${sessionId}`;
  }

  emit(sessionId: string, event: string, ...args: unknown[]) {
    this.namespace?.to(DinerRealtime.room(sessionId)).emit(event, ...args);
  }

  static guestRoom(sessionId: string, guestId: number) {
    return `diner-guest:${sessionId}:${guestId}`;
  }

  emitGuest(
    sessionId: string,
    guestId: number,
    event: string,
    ...args: unknown[]
  ) {
    this.namespace
      ?.to(DinerRealtime.guestRoom(sessionId, guestId))
      .emit(event, ...args);
  }

  // --- Shared cart --------------------------------------------------------

  cart(sessionId: string, guestId: number): DinerCartItemDto[] {
    return [...(this.carts.get(sessionId)?.get(guestId)?.values() ?? [])];
  }

  cartEntries(
    sessionId: string,
    guestId: number,
  ): [string, DinerCartItemDto][] {
    return [...(this.carts.get(sessionId)?.get(guestId)?.entries() ?? [])];
  }

  private guestCart(sessionId: string, guestId: number) {
    let guests = this.carts.get(sessionId);
    if (!guests) this.carts.set(sessionId, (guests = new Map()));
    let cart = guests.get(guestId);
    if (!cart) guests.set(guestId, (cart = new Map()));
    return cart;
  }

  putCartItem(
    sessionId: string,
    guestId: number,
    key: string,
    item: DinerCartItemDto,
  ) {
    const cart = this.guestCart(sessionId, guestId);
    if (!cart.has(key) && cart.size >= 100) {
      throw appError(
        BadRequestException,
        'DINER_CART_FULL',
        'El carrito está lleno.',
      );
    }
    cart.set(key, item);
  }

  incrementCartItem(
    sessionId: string,
    guestId: number,
    key: string,
    item: DinerCartItemDto,
    delta: number,
  ) {
    const cart = this.guestCart(sessionId, guestId);
    const qty = (cart.get(key)?.qty ?? 0) + delta;
    if (qty <= 0) {
      cart.delete(key);
      return;
    }
    if (qty > 50)
      throw appError(
        BadRequestException,
        'DINER_QTY_MAX',
        'La cantidad máxima es 50.',
      );
    cart.set(key, { ...item, qty, lineTotal: qty * item.unitPrice });
  }

  removeCartItem(sessionId: string, guestId: number, key: string) {
    this.carts.get(sessionId)?.get(guestId)?.delete(key);
  }

  removeKeys(sessionId: string, guestId: number, keys: string[]) {
    const cart = this.carts.get(sessionId)?.get(guestId);
    for (const key of keys) cart?.delete(key);
  }

  clearCart(sessionId: string) {
    this.carts.delete(sessionId);
  }

  /** Disconnect every guest of a finished visit and forget its cart. */
  closeSession(sessionId: string, tableId: string) {
    this.clearCart(sessionId);
    this.emit(sessionId, 'TableClosed', tableId);
    this.namespace
      ?.in(DinerRealtime.room(sessionId))
      .socketsLeave(DinerRealtime.room(sessionId));
  }

  /**
   * Runs `fn` after any earlier call with the same key has finished, so two
   * rounds sent at the same moment from one table cannot both open a tab.
   */
  async serialize<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    const run = previous.catch(() => undefined).then(fn);
    this.locks.set(key, run);
    try {
      return await run;
    } finally {
      if (this.locks.get(key) === run) this.locks.delete(key);
    }
  }
}
