import { DinerService } from './diner.service';

describe('DinerService cancellation tracking', () => {
  const makeService = (items: unknown[] = []) => {
    const prisma = {
      dinerRound: {
        findFirst: jest.fn().mockResolvedValue({ sessionId: 'session' }),
        findMany: jest.fn().mockResolvedValue([{ id: 41, createdAt: new Date('2025-01-01') }]),
      },
      orderItem: { findMany: jest.fn().mockResolvedValue([]) },
      order: { findUnique: jest.fn().mockResolvedValue({ status: 'CANCELLED', tableId: 'table' }) },
      dinerSession: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', table: { qrToken: 'qr' } }) },
    };
    const live = { emit: jest.fn() };
    const service = new DinerService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      live as never,
    ) as any;
    service.trackingFor = jest.fn().mockResolvedValue(
      items.length
        ? [{ roundId: 41, eventId: 41, status: 'cancelled', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: null }]
        : [],
    );
    return { service, prisma, live };
  };

  it('emits cancelled tracking for cancelled order rounds after kot.updated without an id', async () => {
    const { service, live } = makeService([{}]);
    await service.onBranchEvent('branch', 'kot.updated', { orderId: 'order' });
    await service.onBranchEvent('branch', 'order.updated', { id: 'order' });
    expect(live.emit).toHaveBeenCalledWith(
      'session',
      'OrderStatusChanged',
      expect.objectContaining({ roundId: 41, status: 'cancelled' }),
    );
  });

  it('emits cancelled tracking for an emptied round in kot.updated payload', async () => {
    const { service, live } = makeService([{}]);
    service.trackingFor = jest.fn().mockResolvedValue([
      { roundId: 41, eventId: 41, status: 'cancelled', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: null },
    ]);
    await service.onBranchEvent('branch', 'kot.updated', {
      orderId: 'order',
      dinerRoundIds: [41],
    });
    expect(live.emit).toHaveBeenCalledWith(
      'session',
      'OrderStatusChanged',
      expect.objectContaining({ roundId: 41, status: 'cancelled' }),
    );
  });
});
