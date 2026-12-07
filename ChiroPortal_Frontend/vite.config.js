import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // Calls to /api/... are forwarded to the ASP.NET Core backend
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5223',
        changeOrigin: true,
      },
    },
  },
})
