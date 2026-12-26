import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Loopback only. Do not change the host without owner approval (no LAN binding).
const local = { host: '127.0.0.1', port: 5173, strictPort: true }

export default defineConfig(({ command, mode }) => ({
  // Fast Refresh retains unmounted R3F roots in its development registry.
  // Use Vite's normal TSX reloads by default. Opt in with npm run dev -- --mode refresh.
  oxc: { jsx: { runtime: 'automatic' } },
  plugins: command === 'build' || mode === 'refresh' ? [react()] : [],
  server: local,
  preview: local,
}))
