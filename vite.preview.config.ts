import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Browser-only preview server for visual QA. The shipped app is built by
// electron-vite and always talks to the Electron preload bridge.
export default defineConfig({
  root: 'src/renderer',
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    host: '127.0.0.1'
  }
})
