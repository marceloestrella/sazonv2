import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API = 'http://localhost:5245'
const SIGNALR_UTILS = /@microsoft\/signalr\/dist\/esm\/Utils\.js$/

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'fix-signalr-pure-annotations',
      enforce: 'pre',
      transform(code, id) {
        if (!SIGNALR_UTILS.test(id)) return null

        return code.replaceAll('/*#__PURE__*/ function', '/* @__NO_SIDE_EFFECTS__ */ function')
      },
    },
  ],
  build: {
    outDir: '../Sazon.Api/wwwroot',
    emptyOutDir: true,
  },
  server: {
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/hubs': { target: API, ws: true, changeOrigin: true },
    },
  },
})
