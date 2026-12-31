import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The city list is one deliberate, lazily loaded chunk.
  build: { chunkSizeWarningLimit: 4000 },
})
