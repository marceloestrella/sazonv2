import { DinerRealtime } from './diner-realtime';
import type { DinerCartItemDto } from '@nodedr-restaurant/types';

const item = (qty = 1): DinerCartItemDto => ({
  dishId: 'dish',
  name: 'Dish',
  tone: '',
  qty,
  unitPrice: 10,
  lineTotal: qty * 10,
  options: [],
  removals: [],
  notes: '',
  who: 'Ana',
  whoColor: '',
  modifierIds: [],
});

describe('DinerRealtime guest carts', () => {
  it('isolates carts by guest', () => {
    const live = new DinerRealtime();
    live.putCartItem('s1', 1, 'a', item());
    live.putCartItem('s1', 2, 'b', item());
    expect(live.cart('s1', 1)).toHaveLength(1);
    expect(live.cartEntries('s1', 1).map(([key]) => key)).toEqual(['a']);
    expect(live.cartEntries('s1', 2).map(([key]) => key)).toEqual(['b']);
  });

  it('increments, recalculates totals, removes at zero, and caps quantity at 50', () => {
    const live = new DinerRealtime();
    live.putCartItem('s1', 1, 'a', item());
    live.incrementCartItem('s1', 1, 'a', item(), 2);
    expect(live.cart('s1', 1)[0]).toMatchObject({ qty: 3, lineTotal: 30 });
    live.incrementCartItem('s1', 1, 'a', item(), 47);
    expect(live.cart('s1', 1)[0].qty).toBe(50);
    expect(() => live.incrementCartItem('s1', 1, 'a', item(), 1)).toThrow();
    live.incrementCartItem('s1', 1, 'a', item(), -50);
    expect(live.cart('s1', 1)).toEqual([]);
  });
});
