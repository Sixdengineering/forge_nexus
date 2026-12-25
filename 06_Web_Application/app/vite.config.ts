import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Loopback only. Do not change the host without owner approval (no LAN binding).
const local = { host: '127.0.0.1', port: 5173, strictPort: true }

export default defineConfig({
  plugins: [react()],
  server: local,
  preview: local,
})
