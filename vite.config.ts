import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const BUILD = new Date().toISOString()

export default defineConfig({
  // GitHub Pages serves the app from /<repo name>/; the publish workflow sets this.
  base: process.env.BASE_PATH || '/',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    react(),
    // Left out of the offline copy on purpose, so Refresh app always sees what is really published.
    { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }) } },
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // Everything is stored on the phone at first launch, so play never needs a signal.
        globPatterns: ['**/*.{js,css,html,webp,png,woff2}'],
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
  test: { include: ['tests/**/*.test.ts'] },
})
