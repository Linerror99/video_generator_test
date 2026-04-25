import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // Proxy /api calls to Cloud Run in dev (optional — set VITE_API_URL instead)
    // proxy: {
    //   '/api': { target: 'https://your-cloud-run-url.run.app', changeOrigin: true }
    // }
  },
})
