# Runner (Expo Go)

App para el personal de piso: muestra los platillos listos en cocina, las
llamadas y solicitudes de cuenta, las mesas y el cobro de cuentas. Se conecta
al backend de sazonv2 mediante REST y socket.io.

## Configurar el servidor

Al abrir la app por primera vez, escanea un QR que contenga únicamente la URL
del backend, por ejemplo `https://sazon.ejemplo.com`. La app comprueba la
conexión con `GET /api/health` y guarda la URL en el dispositivo. También
puedes escribirla manualmente, por ejemplo en el simulador.

El personal inicia sesión con el correo o teléfono y la contraseña de una
cuenta que tenga los permisos `tables.view`, `orders.edit` y `bills.print`.
El rol **Mesero** incluye esos permisos. Los cobros aparecen en ventas, pagos
y cierre de caja del back office.

## Ejecutar en un teléfono

1. Instala **Expo Go** y conecta el teléfono a la misma red Wi-Fi que el
   equipo de desarrollo y el backend.
2. Inicia el backend desde la raíz del repositorio:

   ```sh
   pnpm --filter @nodedr-restaurant/backend dev
   ```

3. Inicia Expo:

   ```sh
   pnpm --filter @nodedr-restaurant/runner start
   ```

4. Escanea con Expo Go el QR que aparece en la terminal. Cuando abra Runner,
   escanea el QR del servidor generado por separado. El teléfono debe poder
   acceder a esa URL.

Para desarrollo, puedes copiar `.env.example` a `.env` y definir
`EXPO_PUBLIC_API_URL`; esta variable configura el servidor automáticamente y
evita el escaneo inicial. Reinicia Expo al cambiar `.env`.
