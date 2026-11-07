# Sazón Runner — Expo Go

This is the mobile runner app. Expo Go loads its JavaScript bundle; it is not an
App Store or Play Store release.

## Run on a phone

1. Install **Expo Go** on the phone and connect it to the same Wi-Fi network as
   the development machine.
2. Copy `.env.example` to `.env`. Set `EXPO_PUBLIC_API_URL` to the LAN address
   of the machine that runs the API.
3. In one terminal, start the API so it accepts LAN requests:

   ```sh
   ASPNETCORE_URLS=http://0.0.0.0:5245 dotnet run --project ../Sazon.Api --no-launch-profile
   ```

4. In another terminal, start Expo:

   ```sh
   npm install
   npm start
   ```

5. Scan the QR code shown in the terminal with Expo Go. If the network blocks
   device discovery, use `npm start -- --tunnel`; the API still needs to be
   reachable from the phone (normally through the same Wi-Fi network).

The API URL is embedded when Metro starts. Restart Expo after changing `.env`.
