import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: { port: 5203, host: '127.0.0.1', strictPort: true },
  preview: { port: 5203, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
