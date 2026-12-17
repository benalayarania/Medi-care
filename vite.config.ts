import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './', // relative paths: works under any GitHub Pages address
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: './tests/setup.ts', testTimeout: 20000 },
})
