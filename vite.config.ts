import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // Everything is stored on the phone at first launch, so play never needs a signal.
        globPatterns: ['**/*.{js,css,html,webp,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: 'Family Bingo', short_name: 'Bingo', description: 'A scavenger hunt bingo board for every family trip.',
        display: 'standalone', orientation: 'portrait', background_color: '#f6f5f1', theme_color: '#f6f5f1',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  test: { include: ['tests/**/*.test.{ts,mjs}'] },
})
