# Sazón guest app

## E2E

Run the suite against an isolated PostgreSQL database named `diner_e2e`. The seed script refuses database names that do not contain `e2e` or `test`.

```sh
cd apps/backend
export DATABASE_URL='postgresql://nodedr:<password>@127.0.0.1:5433/diner_e2e'
npx prisma generate   # a stale client can import the drinks as "comida"
npx prisma migrate deploy
npx ts-node prisma/seed.ts
npx ts-node prisma/import-sazon-menu.ts --branch demo-branch --tax 16 --replace
npx ts-node prisma/seed-diner-e2e.ts
PORT=4001 JWT_SECRET='replace-with-a-random-secret-of-at-least-40-characters' JWT_SECRET_STATE_FILE=/tmp/sazon-e2e-jwt-secret THROTTLE_DISABLED=true npx nest start
```

Before each rerun, run `npx ts-node prisma/seed-diner-e2e.ts` again: it closes the open table sessions on the e2e tables so guests from earlier runs don't pile up.

In another terminal, run the browser suite:

```sh
cd apps/diner
npm run test:e2e
```

The Playwright server uses port 5174 by default (`DINER_E2E_PORT` overrides it), starts Vite with strict port binding and `/` as its base, and proxies API and socket traffic to `VITE_API_TARGET` (default `http://localhost:4001`). `THROTTLE_DISABLED=true` disables HTTP throttling for this local E2E run, including route-specific limits. Leave it unset in normal environments.
