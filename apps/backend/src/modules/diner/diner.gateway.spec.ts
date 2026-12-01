import { DinerGateway } from './diner.gateway';
import { DinerRealtime } from './diner-realtime';
import type { DinerContext } from './diner.service';
import type { Socket } from 'socket.io';

const ctx: DinerContext = {
  sessionId: 'session',
  tableId: 'table',
  qrToken: '12345678',
  branchId: 'branch',
  guestId: 1,
  guestName: 'Ana',
  color: 'rojo',
};
const item = (who = 'Ana', name = 'Dish') => ({
  dishId: 'dish',
  name,
  tone: '',
  qty: 1,
  unitPrice: 10,
  lineTotal: 10,
  options: [],
  removals: [],
  notes: '',
  who,
  whoColor: '',
  modifierIds: [],
});

function harness() {
  const live = new DinerRealtime();
  const sendRound = jest.fn(async (_context, dto) => ({
    round: { id: 1, who: dto.who, items: [], time: '12:00' },
    replay: false,
  }));
  const diner = { sendRound, roundTracking: jest.fn(async () => null) };
  const gateway = new DinerGateway(diner as never, live);
  const client = {
    data: { ctx, hits: [] },
    id: 'socket',
    emit: jest.fn(),
  } as unknown as Socket;
  return { gateway, live, client, sendRound };
}

describe('DinerGateway guest cart ownership and sending', () => {
  it('stores AddCartItem and IncrementCartItem under the socket guest name', async () => {
    const { gateway, live, client } = harness();
    await expect(
      gateway.addCartItem(client, [item('Beto'), 'k1']),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      gateway.incrementCartItem(client, [item('ANA '), 'k2', 1]),
    ).resolves.toMatchObject({ ok: true });
    const cart = live.cart(ctx.sessionId, ctx.guestId);
    expect(cart).toHaveLength(2);
    expect(cart.every((entry) => entry.who === 'Ana')).toBe(true);
  });

  it('sends only present distinct keys and returns null on an identical retry', async () => {
    const { gateway, live, client, sendRound } = harness();
    live.putCartItem(ctx.sessionId, ctx.guestId, 'keep', item('Ana', 'Kept'));
    live.putCartItem(ctx.sessionId, ctx.guestId, 'gone', item('Ana', 'Gone'));
    live.removeCartItem(ctx.sessionId, ctx.guestId, 'gone');
    const dto = {
      who: 'spoof',
      items: [],
      keys: ['keep', 'keep', 'gone'],
      requestId: 'request-123',
    };
    const first = await gateway.sendOrder(client, dto);
    const second = await gateway.sendOrder(client, dto);
    expect(sendRound).toHaveBeenCalledTimes(1);
    expect(sendRound.mock.calls[0][1]).toMatchObject({
      who: 'Ana',
      items: [{ name: 'Kept', who: 'Ana' }],
    });
    expect(first).toMatchObject({ ok: true });
    expect(second).toMatchObject({ ok: true, data: null });
  });

  it('rejects legacy sends containing another guest item', async () => {
    const { gateway, client, sendRound } = harness();
    const response = await gateway.sendOrder(client, {
      who: 'Ana',
      items: [item('Beto')],
    });
    expect(response).toMatchObject({ ok: false, status: 403 });
    expect(sendRound).not.toHaveBeenCalled();
  });
});
