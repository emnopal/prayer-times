import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [tailwindcss()],
  // The city list is one deliberate, lazily loaded chunk.
  build: { chunkSizeWarningLimit: 4000 },
})
