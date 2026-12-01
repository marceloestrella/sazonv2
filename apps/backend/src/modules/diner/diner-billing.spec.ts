import {
  computeBill,
  kitchenNoteFor,
  splitTip,
  trackingStatusOf,
} from './diner-billing';

describe('trackingStatusOf', () => {
  it('is open while nothing was touched', () => {
    expect(trackingStatusOf(['NEW', 'NEW'])).toBe('open');
    expect(trackingStatusOf([])).toBe('open');
  });

  it('is acknowledged once the kitchen took any line', () => {
    expect(trackingStatusOf(['NEW', 'ACCEPTED'])).toBe('acknowledged');
    expect(trackingStatusOf(['PREPARING', 'READY'])).toBe('acknowledged');
  });

  it('is on the way when every line is ready or served', () => {
    expect(trackingStatusOf(['READY', 'SERVED'])).toBe('on_the_way');
  });

  it('is resolved when every line was served', () => {
    expect(trackingStatusOf(['SERVED', 'SERVED'])).toBe('resolved');
  });

  it('ignores cancelled and rejected lines', () => {
    expect(trackingStatusOf(['SERVED', 'CANCELLED'])).toBe('resolved');
    expect(trackingStatusOf(['NEW', 'REJECTED'])).toBe('open');
    expect(trackingStatusOf(['CANCELLED'])).toBe('cancelled');
  });
});

describe('computeBill', () => {
  const tabs = [
    { guestName: 'Ana', color: 'rojo', orderId: 'o1', balance: 200 },
    { guestName: 'Beto', color: 'verde', orderId: 'o2', balance: 150.5 },
  ];

  it('adds the selected tabs and the tip on top', () => {
    const bill = computeBill({
      payerName: 'Ana',
      guestNames: ['Ana', 'Beto'],
      method: 'card',
      tipPercent: 10,
      tabs,
    });
    expect(bill.subtotal).toBe(350.5);
    expect(bill.tip).toBe(35.05);
    expect(bill.total).toBe(385.55);
    expect(bill.shares).toEqual([
      { name: 'Ana', color: 'rojo', subtotal: 200 },
      { name: 'Beto', color: 'verde', subtotal: 150.5 },
    ]);
  });

  it('changes version when the figures change', () => {
    const base = {
      payerName: 'Ana',
      guestNames: ['Ana'],
      method: 'cash' as const,
      tabs,
    };
    const a = computeBill({ ...base, tipPercent: 0 });
    const b = computeBill({ ...base, tipPercent: 15 });
    const c = computeBill({
      ...base,
      tipPercent: 0,
      tabs: [{ ...tabs[0], balance: 260 }],
    });
    expect(a.version).not.toBe(b.version);
    expect(a.version).not.toBe(c.version);
    expect(computeBill({ ...base, tipPercent: 0 }).version).toBe(a.version);
  });

  it('refuses an account with nothing to pay', () => {
    expect(() =>
      computeBill({
        payerName: 'Ana',
        guestNames: ['Carla'],
        method: 'cash',
        tipPercent: 0,
        tabs,
      }),
    ).toThrow('Carla');
  });
});

describe('splitTip', () => {
  it('splits by balance and always adds up to the tip', () => {
    const parts = splitTip(
      [
        { orderId: 'a', balance: 100 },
        { orderId: 'b', balance: 100 },
        { orderId: 'c', balance: 100 },
      ],
      10,
    );
    expect(parts.get('a')).toBe(3.33);
    expect(parts.get('b')).toBe(3.33);
    expect(parts.get('c')).toBe(3.34);
  });
});

describe('kitchenNoteFor', () => {
  it('lists removals then the note', () => {
    expect(kitchenNoteFor(['cebolla', 'cilantro'], 'bien dorado')).toBe(
      'Sin cebolla · Sin cilantro · bien dorado',
    );
    expect(kitchenNoteFor([], '  ')).toBeUndefined();
  });
});
