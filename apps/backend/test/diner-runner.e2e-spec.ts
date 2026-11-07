/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-argument -- supertest bodies and socket payloads are untyped by design */
// Guest table app + runner app end to end, against a REAL migrated + seeded
// Postgres. Opt-in so a plain `npm run test:e2e` never needs a database:
//   DATABASE_URL=... JWT_SECRET=x npx prisma migrate deploy &&
//   npx ts-node prisma/seed.ts && DINER_E2E=1 npm run test:e2e -- diner-runner
// Uses the seeded demo branch (owner@demo.local / Password123!).
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import cookieParser from 'cookie-parser';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

const run = process.env.DINER_E2E ? describe : describe.skip;
const BRANCH = 'demo-branch';
const ITEM = 'demo-item-cola';

type Ack = { ok: boolean; data?: any; error?: string; status?: number };

jest.setTimeout(30_000);

run('Diner + runner apps (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let base: string;
  let qr: string;
  let tableId: string;
  let token: string;
  const sockets: Socket[] = [];

  const http = () => request(app.getHttpServer());
  const pub = (path = '') => `/api/v1/diner/${qr}${path}`;
  const runner = (path: string) =>
    `/api/v1/runner${path}${path.includes('?') ? '&' : '?'}branchId=${BRANCH}`;

  const connect = async (guestId: number, announce = false) => {
    const socket = io(`${base}/diner`, { transports: ['websocket'] });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    const ack: Ack = await socket.emitWithAck('JoinTableGroup', {
      qrToken: qr,
      guestId,
      announce,
    });
    expect(ack.ok).toBe(true);
    return socket;
  };

  const next = (
    socket: Socket,
    event: string,
    match?: (...a: any[]) => boolean,
  ) =>
    new Promise<any[]>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`timed out waiting for ${event}`)),
        5000,
      );
      const handler = (...args: any[]) => {
        if (match && !match(...args)) return;
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(args);
      };
      socket.on(event, handler);
    });

  const cartItem = (who: string, qty = 1) => ({
    dishId: ITEM,
    name: 'Cola',
    tone: 'rojo',
    qty,
    unitPrice: 0,
    lineTotal: 0,
    options: [],
    removals: ['hielo'],
    notes: '',
    who,
    whoColor: who === 'Ana' ? '#f00' : '#0f0',
    modifierIds: [],
  });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api', { exclude: [] });
    await app.listen(0);
    base = (await app.getUrl()).replace('[::1]', 'localhost');
    prisma = app.get(PrismaService);

    const table = await prisma.table.findFirstOrThrow({
      where: { floor: { branchId: BRANCH } },
      orderBy: { number: 'desc' },
    });
    tableId = table.id;
    qr = `e2e-${randomUUID()}`;
    await prisma.table.update({
      where: { id: table.id },
      data: { qrToken: qr },
    });
    // Start from a free table: nothing left open by earlier runs.
    await prisma.order.updateMany({
      where: { tableId, status: { in: ['OPEN', 'BILLED'] } },
      data: { status: 'CANCELLED' },
    });
    await prisma.dinerSession.updateMany({
      where: { tableId },
      data: { status: 'CLOSED' },
    });

    const res = await http()
      .post('/api/v1/auth/token')
      .send({ email: 'owner@demo.local', password: 'Password123!' })
      .expect(201);
    token = res.body.token;
    expect(res.body.expiresAt).toBeTruthy();
  });

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  });

  it('serves the table and its menu by QR token only', async () => {
    const table = await http().get(pub()).expect(200);
    expect(table.body.tableId).toBe(qr);
    const menu = await http().get(pub('/menu')).expect(200);
    expect(menu.body.dishes.some((d: any) => d.id === ITEM)).toBe(true);
    expect(menu.body.categories.length).toBeGreaterThan(0);
    await http().get('/api/v1/diner/not-a-real-token/menu').expect(404);
  });

  it('runs a whole visit: order, kitchen, runner, split payment, close', async () => {
    const ana = await http()
      .post(pub('/join'))
      .send({ name: 'Ana', color: '#f00' })
      .expect(201);
    expect(ana.body).toMatchObject({ created: true, tableId: qr });
    const again = await http()
      .post(pub('/join'))
      .send({ name: 'Ana', color: '#f00' })
      .expect(201);
    expect(again.body).toMatchObject({
      guestId: ana.body.guestId,
      created: false,
    });
    const beto = await http()
      .post(pub('/join'))
      .send({ name: 'Beto', color: '#0f0' })
      .expect(201);

    const anaSocket = await connect(ana.body.guestId);
    const betoSocket = await connect(beto.body.guestId, true);

    // Shared cart: what Beto adds, Ana sees.
    const snapshot = next(
      anaSocket,
      'CartSnapshot',
      (items) => items.length === 1,
    );
    const added: Ack = await betoSocket.emitWithAck(
      'AddCartItem',
      cartItem('Beto'),
      'k1',
    );
    expect(added.ok).toBe(true);
    expect((await snapshot)[0][0].who).toBe('Beto');

    // One round with lines for two guests: one tab (order) per guest.
    const requestId = randomUUID();
    const newRound = next(anaSocket, 'NewRound');
    const sent: Ack = await anaSocket.emitWithAck('SendOrder', {
      who: 'Ana',
      requestId,
      items: [cartItem('Ana', 2), cartItem('Beto')],
    });
    expect(sent.ok).toBe(true);
    expect((await newRound)[0].id).toBe(sent.data.id);
    const replay: Ack = await anaSocket.emitWithAck('SendOrder', {
      who: 'Ana',
      requestId,
      items: [cartItem('Ana', 2), cartItem('Beto')],
    });
    expect(replay.data.id).toBe(sent.data.id);

    const orders = await prisma.order.findMany({
      where: { tableId, status: 'OPEN' },
      include: { kots: true, items: true },
    });
    expect(orders.map((o) => o.guestName).sort()).toEqual(['Ana', 'Beto']);
    expect(orders.every((o) => o.type === 'QR_ORDER')).toBe(true);
    expect(orders.flatMap((o) => o.items)[0].kitchenNote).toBe('Sin hielo');
    const kots = orders.flatMap((o) => o.kots);
    expect(kots.length).toBe(2);

    const rounds = await http().get(pub('/orders')).expect(200);
    expect(rounds.body).toHaveLength(1);
    expect(rounds.body[0].items).toHaveLength(2);
    const tracking = await http().get(pub('/order-tracking')).expect(200);
    expect(tracking.body[0].status).toBe('open');

    // Kitchen moves the tickets; the table follows along.
    const kds = (id: string, status: string) =>
      http()
        .patch(`/api/v1/kds/tickets/${id}/status?branchId=${BRANCH}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status })
        .expect(200);
    const acknowledged = next(
      anaSocket,
      'OrderStatusChanged',
      (t) => t.roundId === sent.data.id && t.status === 'acknowledged',
    );
    await kds(kots[0].id, 'ACCEPTED');
    await acknowledged;
    for (const kot of kots) {
      if (kot.id !== kots[0].id) await kds(kot.id, 'ACCEPTED');
      await kds(kot.id, 'PREPARING');
      await kds(kot.id, 'READY');
    }

    // The runner (bearer token) sees the ready food and delivers it.
    const queue = await http()
      .get(runner('/queue'))
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const ready = queue.body.filter(
      (i: any) => i.kind === 'kitchen' && i.tableId === tableId,
    );
    expect(ready).toHaveLength(2);
    const resolved = next(
      anaSocket,
      'OrderStatusChanged',
      (t) => t.roundId === sent.data.id && t.status === 'resolved',
    );
    for (const item of ready) {
      await http()
        .post(runner(`/kots/${item.id}/served`))
        .set('Authorization', `Bearer ${token}`)
        .expect(201);
    }
    await resolved;

    // Ana pays her own tab by card with 10% tip.
    const asked: Ack = await anaSocket.emitWithAck('RequestPayment', {
      guestNames: ['Ana'],
      method: 'card',
      tipPercent: 10,
    });
    expect(asked.ok).toBe(true);
    const anaTab = orders.find((o) => o.guestName === 'Ana')!;
    expect(asked.data.subtotal).toBe(Number(anaTab.totalAmount));

    const billQueue = await http()
      .get(runner('/queue'))
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const bill = billQueue.body.find(
      (i: any) => i.kind === 'bill' && i.tableId === tableId,
    );
    expect(bill.bill.total).toBe(asked.data.total);

    await http()
      .post(runner(`/requests/${bill.id}/resolve`))
      .set('Authorization', `Bearer ${token}`)
      .expect(409);
    await http()
      .post(runner(`/requests/${bill.id}/collect`))
      .set('Authorization', `Bearer ${token}`)
      .send({ version: 'stale' })
      .expect(409);

    const paid = next(anaSocket, 'PaymentRegistered');
    await http()
      .post(runner(`/requests/${bill.id}/collect`))
      .set('Authorization', `Bearer ${token}`)
      .send({ version: bill.bill.version })
      .expect(201);
    const [payment] = await paid;
    expect(payment).toMatchObject({
      payerName: 'Ana',
      payment: { guestNames: ['Ana'] },
      tableSessionStatus: 'consuming',
    });
    const anaOrder = await prisma.order.findUniqueOrThrow({
      where: { id: anaTab.id },
      include: { payments: true },
    });
    expect(anaOrder.status).toBe('PAID');
    expect(Number(anaOrder.tipAmount)).toBe(asked.data.tip);
    const state = await http().get(pub('/session')).expect(200);
    expect(state.body.paidGuestNames).toEqual(['Ana']);

    // Beto pays the rest in cash: the visit ends for everyone.
    const betoBill: Ack = await betoSocket.emitWithAck('RequestPayment', {
      guestNames: ['Beto'],
      method: 'cash',
      tipPercent: 0,
    });
    expect(betoBill.ok).toBe(true);
    const queue2 = await http()
      .get(runner('/queue'))
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const bill2 = queue2.body.find(
      (i: any) => i.kind === 'bill' && i.tableId === tableId,
    );
    const settled = next(
      betoSocket,
      'PaymentRegistered',
      (p) => p.tableSessionStatus === 'settled',
    );
    const closed = next(anaSocket, 'TableClosed');
    await http()
      .post(runner(`/requests/${bill2.id}/collect`))
      .set('Authorization', `Bearer ${token}`)
      .send({ version: bill2.bill.version, tendered: 500 })
      .expect(201);
    expect((await settled)[0].payerName).toBe('Beto');
    expect((await closed)[0]).toBe(qr);

    // A browser restored from the paid visit must start over.
    await http()
      .post(pub('/join'))
      .send({ name: 'Ana', color: '#f00', guestId: ana.body.guestId })
      .expect(410);
    const fresh = await http().get(pub('/session')).expect(200);
    expect(fresh.body.guests).toEqual([]);
  });

  it('lets a native app open the staff socket with a token', async () => {
    // forceNew: socket.io-client would otherwise reuse the /diner sockets'
    // connection, which ignores this socket's branchId query.
    const socket = io(base, {
      forceNew: true,
      transports: ['websocket'],
      auth: { token },
      query: { branchId: BRANCH },
    });
    sockets.push(socket);
    const changed = next(socket, 'table.request');
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    // Something on the branch happens: the socket receives it.
    const guest = await http()
      .post(pub('/join'))
      .send({ name: 'Carla', color: '#00f' })
      .expect(201);
    const carla = await connect(guest.body.guestId);
    const called: Ack = await carla.emitWithAck(
      'CallWaiter',
      'Más servilletas',
    );
    expect(called.ok).toBe(true);
    await changed;

    const tables = await http()
      .get(runner('/tables'))
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const row = tables.body.find((t: any) => t.tableId === tableId);
    expect(row.openRequests).toBeGreaterThan(0);
    const detail = await http()
      .get(runner(`/tables/${tableId}`))
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(detail.body.requests[0].reason).toBe('Más servilletas');
  });

  it('refuses acting on a table before joining it', async () => {
    const socket = io(`${base}/diner`, { transports: ['websocket'] });
    sockets.push(socket);
    await new Promise<void>((resolve) =>
      socket.once('connect', () => resolve()),
    );
    const ack: Ack = await socket.emitWithAck('SendOrder', {
      who: 'X',
      items: [cartItem('X')],
    });
    expect(ack).toMatchObject({ ok: false, status: 410 });
  });
});
