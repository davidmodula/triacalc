import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // « prompt » : la nouvelle version est proposée (bandeau « Recharger »), jamais imposée en pleine saisie.
      registerType: 'prompt',
      // L'enregistrement est fait dans src/components/UpdatePrompt.jsx (virtual:pwa-register)
      injectRegister: false,
      includeAssets: ['favicon-48x48.png', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
      manifest: {
        id: '/',
        name: 'Triacalc',
        short_name: 'Triacalc',
        description: 'Calculateur de triangles, pentes, conversions multi-unités et élévations hors-ligne.',
        theme_color: '#0b1221',
        background_color: '#0b1221',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'fr-CA',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Icône dédiée : contenu dans la zone sûre (cercle de 40 %) pour les masques Android
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.js'],
  },
})
