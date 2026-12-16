import { defineConfig } from 'vite';

// Relative base => works under GitHub Pages project paths and any static host.
export default defineConfig({
  base: './',
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.amberpay-operator.json', '**/.kajkopay-operator.json'] } },
  build: { target: 'es2022', sourcemap: false },
  define: { global: 'globalThis' },
  test: { include: ['tests/**/*.test.js'], environment: 'node', testTimeout: 30000 },
});
