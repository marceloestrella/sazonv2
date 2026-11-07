# Runner (Expo Go)

Floor staff app: food the kitchen marked ready, waiter calls and bill
requests from the guest table app (apps/diner), the floor's tables, and
collecting bills. It talks to the sazonv2 backend:

- `POST /api/v1/auth/token` to sign in (same email/phone and password as the
  back office), then `Authorization: Bearer <token>`.
- `/api/v1/runner/*` for the queue, tables and actions.
- socket.io (default namespace) with `auth: { token }` and the branch id, for
  live updates.

Sign in with a staff member whose role has `tables.view`, `orders.edit` and
`bills.print` (the built-in **Waiter** role has all three). Charging a bill
goes through the normal checkout, so it shows up in sales, payments and the
cash closing in the back office.

## Run on a phone

1. Install **Expo Go** on the phone and connect it to the same Wi-Fi network as
   the development machine.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the LAN
   address of the machine running the backend.
3. Start the backend from the repo root (`pnpm --filter @nodedr-restaurant/backend dev`).
4. Start Expo:

   ```sh
   pnpm --filter @nodedr-restaurant/runner start
   ```

5. Scan the QR code shown in the terminal with Expo Go. If the network blocks
   device discovery, use `start -- --tunnel`; the backend still needs to be
   reachable from the phone.

The API URL is embedded when Metro starts. Restart Expo after changing `.env`.
