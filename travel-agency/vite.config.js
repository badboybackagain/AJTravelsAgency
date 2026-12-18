import { defineConfig, loadEnv } from 'vite'
import { createRequire } from 'node:module'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'local-package-preview',
      apply: 'serve',
      configureServer(server) {
        if (loadEnv(server.config.mode, server.config.root).VITE_LOCAL_PACKAGE_PREVIEW !== 'true') return
        const preview = createRequire(import.meta.url)('../backend/dev/packagePreview.cjs')
        server.middlewares.use('/api/packages', preview())
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/gsap')) {
            return 'vendor-gsap';
          }
          if (id.includes('node_modules/axios')) {
            return 'vendor-axios';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-lucide';
          }
        },
      },
    },
  },
  server: {
    port: 8080,
    host: true,
    proxy: {
      '/api/auth/magic': { target: 'http://localhost:3001', changeOrigin: true },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
