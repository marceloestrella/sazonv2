import { BadRequestException, Injectable } from '@nestjs/common';
import type { DinerCartItemDto } from '@nodedr-restaurant/types';
import type { Namespace } from 'socket.io';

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
  private readonly carts = new Map<string, Map<string, DinerCartItemDto>>();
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

  // --- Shared cart --------------------------------------------------------

  cart(sessionId: string): DinerCartItemDto[] {
    return [...(this.carts.get(sessionId)?.values() ?? [])];
  }

  putCartItem(sessionId: string, key: string, item: DinerCartItemDto) {
    let cart = this.carts.get(sessionId);
    if (!cart) {
      cart = new Map();
      this.carts.set(sessionId, cart);
    }
    // A table cart is bounded: it is a list of dishes, not a data store.
    if (!cart.has(key) && cart.size >= 100) {
      throw new BadRequestException('El carrito de la mesa está lleno.');
    }
    cart.set(key, item);
  }

  removeCartItem(sessionId: string, key: string) {
    this.carts.get(sessionId)?.delete(key);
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
