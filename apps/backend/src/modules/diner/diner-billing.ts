import { createHash } from 'crypto';
import type {
  DinerBillDetails,
  DinerPaymentMethod,
  DinerTrackingStatus,
  GuestShare,
} from '@nodedr-restaurant/types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Where a round is, from the kitchen ticket lines it produced. Cancelled
 * lines are ignored; a round whose lines were all cancelled counts as done.
 *   open         nothing touched yet
 *   acknowledged the kitchen accepted / is preparing at least one line
 *   on_the_way   every line is ready (or already at the table)
 *   resolved     every line was served
 */
export function trackingStatusOf(statuses: string[]): DinerTrackingStatus {
  const live = statuses.filter((s) => s !== 'CANCELLED' && s !== 'REJECTED');
  if (live.length === 0) return statuses.length ? 'cancelled' : 'open';
  if (live.every((s) => s === 'SERVED')) return 'resolved';
  if (live.every((s) => s === 'READY' || s === 'SERVED')) return 'on_the_way';
  if (live.some((s) => s !== 'NEW')) return 'acknowledged';
  return 'open';
}

export interface GuestTab {
  guestName: string;
  color: string;
  orderId: string;
  /** What is still owed on the order (total minus payments already taken). */
  balance: number;
}

/**
 * The figures a bill request asks the runner to collect: each selected
 * guest's open tab, plus the tip on top. Throws a readable message (shown to
 * the guest) when the selection cannot be billed.
 */
export function computeBill(input: {
  payerName: string;
  guestNames: string[];
  method: DinerPaymentMethod;
  tipPercent: number;
  tabs: GuestTab[];
}): DinerBillDetails {
  const names = [...new Set(input.guestNames.map((n) => n.trim()))];
  if (names.length === 0) {
    throw new Error('Elige al menos una cuenta.');
  }
  if (input.tipPercent < 0 || input.tipPercent > 100) {
    throw new Error('La propina no es válida.');
  }

  const shares: GuestShare[] = [];
  for (const name of names) {
    const tabs = input.tabs.filter((t) => t.guestName === name);
    const subtotal = round2(tabs.reduce((sum, t) => sum + t.balance, 0));
    if (subtotal <= 0) {
      throw new Error(`La cuenta de ${name} no tiene saldo pendiente.`);
    }
    shares.push({ name, color: tabs[0].color, subtotal });
  }

  const subtotal = round2(shares.reduce((sum, s) => sum + s.subtotal, 0));
  const tip = round2((subtotal * input.tipPercent) / 100);
  const total = round2(subtotal + tip);
  const orderIds = input.tabs
    .filter((t) => names.includes(t.guestName))
    .map((t) => `${t.orderId}:${t.balance}`)
    .sort();

  return {
    payerName: input.payerName,
    guestNames: names,
    method: input.method,
    tipPercent: input.tipPercent,
    subtotal,
    tip,
    total,
    shares,
    version: createHash('sha1')
      .update(JSON.stringify([orderIds, input.method, input.tipPercent, total]))
      .digest('hex')
      .slice(0, 16),
  };
}

/**
 * Splits a bill's tip across the orders being paid, in proportion to each
 * order's balance, so the parts always add up to the exact tip.
 */
export function splitTip(
  balances: { orderId: string; balance: number }[],
  tip: number,
): Map<string, number> {
  const out = new Map<string, number>();
  const total = balances.reduce((sum, b) => sum + b.balance, 0);
  let given = 0;
  balances.forEach((b, i) => {
    const part =
      i === balances.length - 1
        ? round2(tip - given)
        : round2(total > 0 ? (tip * b.balance) / total : 0);
    given = round2(given + part);
    out.set(b.orderId, part);
  });
  return out;
}

/** "HH:mm" in the restaurant's timezone. */
export function clockTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

/** The kitchen ticket note for a guest line: removals first, then notes. */
export function kitchenNoteFor(
  removals: string[],
  notes: string,
): string | undefined {
  const parts = [
    ...removals.filter((r) => r.trim()).map((r) => `Sin ${r.trim()}`),
    ...(notes.trim() ? [notes.trim()] : []),
  ];
  return parts.length ? parts.join(' · ').slice(0, 500) : undefined;
}
