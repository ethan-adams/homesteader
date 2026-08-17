import { resolve as resolvePath } from 'node:path'
import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  resolve:
    mode === 'test'
      ? {
          alias: [{ find: /^svelte$/, replacement: resolvePath('node_modules/svelte/src/index-client.js') }],
        }
      : undefined,
  plugins: [svelte()],
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    globals: true,
    environment: 'jsdom',
  },
}))
