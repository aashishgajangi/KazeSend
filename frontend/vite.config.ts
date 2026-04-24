import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icon-*.png'],
      manifest: {
        name: 'KazeSend',
        short_name: 'KazeSend',
        description: 'WhatsApp Business messaging platform',
        theme_color: '#10B981',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/dashboard',
        categories: ['business', 'productivity'],
        icons: [
          { src: '/icon-48.png',            sizes: '48x48',   type: 'image/png' },
          { src: '/icon-72.png',            sizes: '72x72',   type: 'image/png' },
          { src: '/icon-96.png',            sizes: '96x96',   type: 'image/png' },
          { src: '/icon-128.png',           sizes: '128x128', type: 'image/png' },
          { src: '/icon-144.png',           sizes: '144x144', type: 'image/png' },
          { src: '/icon-152.png',           sizes: '152x152', type: 'image/png' },
          { src: '/icon-192.png',           sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-384.png',           sizes: '384x384', type: 'image/png' },
          { src: '/icon-512.png',           sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png',  sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/apple-touch-icon.png',   sizes: '180x180', type: 'image/png' },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https?:\/\/.*\/api\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: { maxEntries: 50, maxAgeSeconds: 300 },
              networkTimeoutSeconds: 10,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\.(?:jpg|jpeg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: /\.(?:woff|woff2|ttf|otf)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/socket\.io/],
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 4502,
    proxy: {
      '/api': { target: 'http://localhost:4501', changeOrigin: true },
      '/socket.io': { target: 'http://localhost:4501', ws: true },
    },
  },
  build: { outDir: 'dist' },
});
