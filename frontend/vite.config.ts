import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// During `npm run dev` the browser calls /api/... and Vite forwards it to the backend.
// In Docker, nginx does the same job (see nginx.conf). The frontend code never needs to know the server address.
// `npm run demo` runs in "demo" mode: a fake in-browser backend is used (see src/lib/demo.ts).
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  define: { 'import.meta.env.VITE_DEMO': JSON.stringify(mode === 'demo' ? 'true' : 'false') },
  server: {
    port: 5173,
    proxy: { '/api': { target: process.env.VITE_API_TARGET || 'http://localhost:8080', changeOrigin: true } },
  },
}))
