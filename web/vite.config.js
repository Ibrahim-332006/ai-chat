import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // In development, forward /api to the Express backend
      '/api': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
  },
})