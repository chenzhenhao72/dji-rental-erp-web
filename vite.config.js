import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import viteCompression from 'vite-plugin-compression'

export default defineConfig({
  cacheDir: process.env.VITE_CACHE_DIR || '.vite-cache/dev',
  plugins: [
    vue(),
    viteCompression({
      algorithm: 'gzip',
      threshold: 10240
    })
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-element-plus': ['element-plus', '@element-plus/icons-vue', '@phosphor-icons/vue'],
          'vendor-core': ['vue', 'vue-router', 'pinia', 'pinia-persistedstate-plugin'],
          'vendor-axios': ['axios']
        }
      }
    },
    chunkSizeWarningLimit: 500
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080',
        changeOrigin: true,
        rewrite: (path) => path,
        configure: (proxy) => {
          // The browser talks to Vite as a same-origin app. Do not forward the
          // dev-server Origin to Spring, whose production CORS allowlist is
          // intentionally restricted to deployed domains.
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        }
      }
    }
  }
})
