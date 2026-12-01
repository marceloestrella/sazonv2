import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const databaseName = new URL(databaseUrl).pathname.slice(1);
if (!/(e2e|test)/i.test(databaseName)) {
  throw new Error(`Refusing to seed non-test database: ${databaseName}`);
}

const prisma = new PrismaClient();
const numbers = ['9', '10', '12', '13', '14', '15', '19', '20'];

async function main() {
  const floor = await prisma.floor.findFirstOrThrow({
    where: { id: 'demo-floor', branchId: 'demo-branch' },
  });
  for (const n of numbers) {
    const qrToken = `mesa-e2e-${n}`;
    const existing = await prisma.table.findFirst({ where: { qrToken } });
    if (existing) {
      await prisma.dinerSession.updateMany({
        where: { tableId: existing.id, status: 'ACTIVE' },
        data: { status: 'CLOSED', closedAt: new Date() },
      });
      await prisma.table.update({
        where: { id: existing.id },
        data: { floorId: floor.id, number: n },
      });
    } else {
      const numbered = await prisma.table.findFirst({ where: { floorId: floor.id, number: n } });
      if (numbered) {
        await prisma.dinerSession.updateMany({
          where: { tableId: numbered.id, status: 'ACTIVE' },
          data: { status: 'CLOSED', closedAt: new Date() },
        });
        await prisma.table.update({ where: { id: numbered.id }, data: { qrToken } });
      } else {
        await prisma.table.create({ data: { floorId: floor.id, number: n, qrToken, capacity: 8 } });
      }
    }
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
