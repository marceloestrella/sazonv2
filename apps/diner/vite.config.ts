import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// sazonv2 backend (apps/backend, PORT in its .env). The app talks to it on
// the same origin: REST under /api and the live table under /socket.io.
const API = process.env.VITE_API_TARGET ?? 'http://localhost:4001'

export default defineConfig({
  // The guest app lives under /mesa/ on the restaurant's web origin (the
  // Next.js app serves it from apps/web/public/mesa), so table QR codes read
  // https://<host>/mesa/t/<qrToken>.
  base: '/mesa/',
  plugins: [react()],
  optimizeDeps: { include: ['react', 'react-dom', 'react-router-dom', 'zustand', 'socket.io-client', 'lucide-react'] },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/socket.io': { target: API, ws: true, changeOrigin: true },
    },
  },
})
