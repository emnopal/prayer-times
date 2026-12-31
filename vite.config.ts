import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // For "@/", which the shadcn command writes in the components that it adds.
  resolve: { tsconfigPaths: true },
  // The city list is one deliberate, lazily loaded chunk.
  build: { chunkSizeWarningLimit: 4000 },
})
